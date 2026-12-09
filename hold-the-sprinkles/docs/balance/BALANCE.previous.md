# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **62 minutes** of play. Milestone M2 builds the systems of the first hour; the runs grow as the later systems are built.
- Seeds: house, 11, 22, 33, 44. Models: steady, expert, casual.
- Gated bands: **all met on every seed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
- CSV: `docs/balance/runs.csv` (one row per run), `purchases.csv`, `samples.csv` (one row a minute), `summary.csv`. The previous report is kept as `docs/balance/BALANCE.previous.md`.

## Reference player (steady), every seed

| Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|
| first sprinkle plucked within 10 s | 1.1 s | 1.1 s | 1.1 s | 1.1 s | 1.1 s | met |
| first sale within 60 s | 10.3 s | 10.3 s | 10.3 s | 10.3 s | 10.3 s | met |
| first purchase within 2 min | 11.4 s | 11.4 s | 11.4 s | 11.4 s | 11.4 s | met |
| the brush within 5 min | 3:21 | 3:22 | 3:45 | 3:50 | 3:22 | met |
| first tile finished within 6 min | 2:50 | 2:57 | 3:04 | 3:05 | 2:57 | met |
| at least 8 purchases by minute 10 | 20 | 20 | 18 | 19 | 20 | met |
| at least 25 purchases by minute 30 | 49 | 49 | 48 | 49 | 49 | met |
| first tube inlet placed by about minute 20 (22:00) | 19:49 | 19:50 | 20:31 | 20:14 | 19:45 | met |
| zone 2 certificate by about minute 20 (22:00) | 17:55 | 17:33 | 18:34 | 18:25 | 17:37 | met |
| first crew placed between minutes 18 and 30 | 21:20 | 21:20 | 22:11 | 21:37 | 21:24 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.129% | 0.131% | 0.125% | 0.125% | 0.130% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.774% | 0.749% | 0.704% | 0.761% | 0.792% | met |
| player's own work at least 40% of removal in every 30-minute window | 61.4% (from 32 min) | 60.9% (from 23 min) | 60.1% (from 31 min) | 61.8% (from 29 min) | 60.3% (from 28 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes *(reported)* | 37 s | 35 s | 38 s | 37 s | 35 s | met |
| median gap between purchases 90 s or less from 0:30 *(reported)* | 40 s | 42 s | 42 s | 42 s | 38 s | met |
| no gap between purchases longer than 4 minutes *(reported)* | 2:56 | 2:28 | 2:59 | 2:57 | 2:49 | met |
| something new: median gap 8 minutes or less *(reported)* | 3:55 | 4:16 | 5:05 | 4:26 | 3:09 | met |
| something new: no gap longer than 15 minutes *(reported)* | 16:24 | 17:25 | 16:39 | 16:45 | 19:04 | not met (reported) |
| no payback under 20 s at purchase *(reported)* | 99.9 s | 99.9 s | 2:39 | 99.9 s | 99.9 s | met |
| median payback a minute or two at the start (first half hour) *(reported)* | 0-30 min: 10:18; 30-60 min: 14:32; 60-90 min: 27:18 | 0-30 min: 10:14; 30-60 min: 15:25; 60-90 min: n/a | 0-30 min: 9:03; 30-60 min: 15:14; 60-90 min: 15:54 | 0-30 min: 10:40; 30-60 min: 17:09; 60-90 min: n/a | 0-30 min: 10:30; 30-60 min: 14:23; 60-90 min: 24:39 | not met (reported) |
| no level over 3x the median payback of its half hour *(reported)* | 15 of 77 | 13 of 76 | 17 of 76 | 13 of 76 | 13 of 79 | not met (reported) |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 4.70x, scraper 1.43x | brush 5.18x, scraper 1.28x | brush 5.09x, scraper 1.40x | brush 4.95x, scraper 1.68x | brush 5.28x, scraper 1.29x | not met (reported) |
| removal rate rises from each ten-minute window to the next *(reported)* | 4.8 < 18.8 < 44.2 < 62.6 < 107.0 < 167.7 /s | 4.9 < 18.9 < 44.8 < 62.6 < 96.8 < 164.4 /s | 4.4 < 17.9 < 43.1 < 59.9 < 89.9 < 153.4 /s | 4.4 < 18.2 < 43.0 < 61.9 < 101.2 < 169.8 /s | 5.0 < 18.4 < 44.5 < 60.1 < 104.6 < 181.9 /s | met |

Why some bands are reported but not gated yet:

- Cadence and novelty: the catalog of M2 holds only the rows of the first hour, and the beats from tickets, milestones and finds arrive in M4.
- Payback: measured and shown; the tuning so far fitted purchase times. The early levels (tweezers past the brush, legs) are the known outliers; see docs/PROGRESS.md, open problems.
- Finish time, the expert and casual finish limits, the crew manager and the other policies need the whole game (M5).

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:21 | 2:50 | 17:55 | 21:20 | 40:28 | 20 / 49 | 0.129% | 0.774% | 61.4% |
| steady | 11 | 3:22 | 2:57 | 17:33 | 21:20 | 42:06 | 20 / 49 | 0.131% | 0.749% | 60.9% |
| steady | 22 | 3:45 | 3:04 | 18:34 | 22:11 | 42:51 | 18 / 48 | 0.125% | 0.704% | 60.1% |
| steady | 33 | 3:50 | 3:05 | 18:25 | 21:37 | 42:23 | 19 / 49 | 0.125% | 0.761% | 61.8% |
| steady | 44 | 3:22 | 2:57 | 17:37 | 21:24 | 39:45 | 20 / 49 | 0.130% | 0.792% | 60.3% |
| expert | house | 1:57 | 2:18 | 10:40 | 15:40 | 34:34 | 24 / 53 | 0.234% | 1.170% | 48.6% |
| expert | 11 | 1:57 | 2:19 | 10:49 | 15:39 | 35:09 | 24 / 53 | 0.216% | 1.137% | 46.6% |
| expert | 22 | 1:57 | 2:18 | 10:53 | 15:52 | 35:28 | 24 / 52 | 0.225% | 1.162% | 48.8% |
| expert | 33 | 1:57 | 2:18 | 10:45 | 16:00 | 35:10 | 23 / 53 | 0.211% | 1.097% | 47.2% |
| expert | 44 | 1:57 | 2:18 | 10:47 | 16:01 | 35:40 | 23 / 52 | 0.210% | 1.089% | 46.5% |
| casual | house | 9:26 | 5:37 | 35:18 | 37:48 | - | 12 / 33 | 0.034% | 0.227% | 65.1% |
| casual | 11 | 9:26 | 5:37 | 35:20 | 37:52 | - | 12 / 33 | 0.034% | 0.228% | 65.3% |
| casual | 22 | 9:26 | 5:38 | 35:23 | 37:55 | - | 12 / 33 | 0.033% | 0.226% | 66.2% |
| casual | 33 | 9:26 | 5:39 | 35:47 | 38:18 | - | 12 / 33 | 0.034% | 0.227% | 65.6% |
| casual | 44 | 9:26 | 5:38 | 35:23 | 37:55 | - | 12 / 33 | 0.033% | 0.228% | 65.7% |

## Reference player on the house seed, minute by minute

| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000% | 1.0 | 0.0 | 0.90 | $0.90 | tweezers | 40 | 1 | 0 | 0 |
| 2 | 0.000% | 1.6 | 0.0 | 0.60 | $1.50 | tweezers | 70 | 1 | 0 | 0 |
| 3 | 0.001% | 2.1 | 0.0 | 2.17 | $3.67 | tweezers | 70 | 1 | 0 | 0 |
| 4 | 0.001% | 1.7 | 0.0 | 1.74 | $5.41 | brush | 70 | 1 | 0 | 0 |
| 5 | 0.002% | 4.6 | 0.0 | 1.87 | $7.28 | brush | 110 | 1 | 0 | 0 |
| 10 | 0.009% | 7.4 | 0.0 | 4.98 | $32.19 | brush | 170 | 1 | 0 | 0 |
| 15 | 0.023% | 14.1 | 0.0 | 10.62 | $85.28 | brush | 260 | 1 | 0 | 0 |
| 20 | 0.045% | 23.5 | 0.0 | 19.49 | $183 | brush | 500 | 2 | 1 | 0 |
| 25 | 0.082% | 32.9 | 5.7 | 60.73 | $486 | brush | 800 | 2 | 1 | 2 |
| 30 | 0.129% | 38.7 | 11.0 | 96.62 | $969 | brush | 1200 | 2 | 2 | 2 |
| 35 | 0.184% | 38.8 | 18.5 | 134.74 | $1,643 | brush | 1200 | 2 | 2 | 3 |
| 40 | 0.249% | 40.8 | 27.2 | 194.87 | $2,618 | brush | 1700 | 3 | 2 | 4 |
| 45 | 0.331% | 46.2 | 39.9 | 339.57 | $4,315 | scraper | 1700 | 3 | 2 | 5 |
| 50 | 0.453% | 78.9 | 49.0 | 550.63 | $7,069 | scraper | 3500 | 3 | 3 | 5 |
| 55 | 0.603% | 103.0 | 53.4 | 733.52 | $10,736 | scraper | 3500 | 3 | 4 | 6 |
| 60 | 0.774% | 110.0 | 69.0 | 922.55 | $15,349 | scraper | 5000 | 3 | 4 | 5 |

## Beats on the house seed (reference player)

- 2:50 first tile finished
- 3:21 tool: pastry brush
- 13:17 system: tube inlets
- 17:55 zone 2 certified
- 20:52 crew: ants
- 37:16 zone 3 certified
- 40:28 tool: bench scraper
- 55:57 zone 1 finished
- 60:48 zone 4 certified

Gaps: median 3:55, longest 16:24. The beat list grows with tickets, milestones and finds (M4).

## Purchases on the house seed (reference player)

| Time | Item | Level | Price | Payback at purchase |
|---|---|---|---|---|
| 0:11 | carry.apron | 1 | $0.30 | 1:40 |
| 0:56 | carry.funnel | 1 | $0.30 | 13:32 |
| 0:56 | tweezers.speed | 1 | $0.30 | 6:07 |
| 1:29 | carry.apron | 2 | $0.40 | 12:00 |
| 3:21 | brush.unlock | 1 | $2.50 | 0:57 |
| 3:21 | tweezers.speed | 2 | $0.40 | 2:27 |
| 3:21 | tweezers.snap | 1 | $0.25 | 3:37 |
| 3:58 | carry.funnel | 2 | $0.80 | 63:42 |
| 4:18 | tweezers.snap | 2 | $0.30 | 7:22 |
| 4:18 | carry.apron | 3 | $0.50 | 15:20 |
| 4:42 | legs.walk | 1 | $0.50 | 65:11 |
| 5:27 | carry.apron | 4 | $2.50 | 70:43 |
| 5:54 | carry.intake | 1 | $2.00 | 11:04 |
| 6:46 | brush.radius | 1 | $2.50 | 6:47 |
| 7:12 | brush.rate | 1 | $2.50 | 7:56 |
| 7:55 | brush.rate | 2 | $3.00 | 10:23 |
| 8:36 | paper.raise | 1 | $4.00 | 4:07 |
| 9:13 | brush.radius | 2 | $3.00 | 4:49 |
| 9:34 | paper.tileBonus | 1 | $3.00 | 5:13 |
| 9:57 | carry.funnel | 3 | $2.50 | 10:07 |
| 10:32 | brush.radius | 3 | $4.00 | 6:56 |
| 11:06 | brush.radius | 4 | $5.00 | 7:23 |
| 11:30 | brush.rate | 3 | $4.00 | 7:27 |
| 11:56 | carry.apron | 5 | $4.00 | 9:32 |
| 12:19 | carry.intake | 2 | $4.00 | 14:15 |
| 12:43 | carry.funnel | 4 | $4.00 | 6:43 |
| 13:17 | legs.permits | 1 | $6.00 | 8:56 |
| 14:13 | brush.radius | 5 | $10.00 | 10:52 |
| 14:39 | carry.intake | 3 | $8.00 | no gain measured |
| 15:12 | brush.rate | 4 | $8.00 | 10:13 |
| 15:36 | legs.walk | 2 | $8.00 | 43:01 |
| 16:14 | carry.tub | 1 | $10.00 | 8:53 |
| 17:55 | paper.cert | 1 | $40.00 | gate |
| 18:53 | paper.raise | 2 | $12.00 | 3:41 |
| 19:19 | carry.funnel | 5 | $10.00 | 12:07 |
| 19:56 | brush.rate | 5 | $12.00 | 13:43 |
| 20:52 | crew.ants | 1 | $50.00 | 5:57 |
| 21:34 | brush.radius | 6 | $15.00 | 3:54 |
| 21:52 | paper.tileBonus | 2 | $15.00 | 8:13 |
| 22:17 | carry.tub | 2 | $15.00 | 15:24 |
| 22:54 | crew.colonies | 1 | $50.00 | 5:12 |
| 23:44 | paper.zoneBonus | 1 | $60.00 | 17:58 |
| 24:28 | legs.skates | 1 | $60.00 | 132:37 |
| 25:10 | carry.intake | 4 | $60.00 | no gain measured |
| 25:49 | legs.permits | 2 | $60.00 | 35:51 |
| 26:43 | carry.tub | 3 | $80.00 | 37:51 |
| 27:39 | paper.raise | 3 | $80.00 | 6:16 |
| 28:26 | crew.antRate | 1 | $80.00 | 32:51 |
| 29:46 | paper.raise | 4 | $150 | 10:50 |
| 30:57 | crew.colonies | 2 | $150 | 11:16 |
| 32:10 | carry.instant | 1 | $150 | 15:58 |
| 33:14 | crew.antRate | 2 | $150 | 14:16 |
| 34:20 | legs.walk | 3 | $150 | 118:25 |
| 37:16 | paper.cert | 2 | $400 | gate |
| 38:10 | crew.colonies | 3 | $200 | 13:42 |
| 38:59 | crew.antRate | 3 | $200 | 13:04 |
| 39:38 | carry.tub | 4 | $200 | 26:32 |
| 40:28 | scraper.unlock | 1 | $250 | 3:22 |
| 41:16 | crew.antRange | 1 | $200 | 13:22 |
| 41:52 | paper.tileBonus | 3 | $200 | 14:50 |
| 42:25 | tweezers.speed | 3 | $200 | no gain measured |
| 42:59 | paper.premium | 1 | $200 | no gain measured |
| 43:39 | scraper.push | 1 | $250 | 8:38 |
| 44:23 | crew.colonies | 4 | $250 | 9:08 |
| 45:02 | scraper.push | 2 | $300 | 12:27 |
| 45:35 | carry.tub | 5 | $250 | 14:35 |
| 46:12 | scraper.width | 1 | $250 | 11:45 |
| 46:42 | scraper.width | 2 | $300 | 13:08 |
| 47:22 | scraper.push | 3 | $400 | 9:29 |
| 47:55 | carry.hopper | 1 | $300 | 15:26 |
| 48:36 | legs.permits | 3 | $250 | 14:29 |
| 49:09 | paper.premium | 2 | $500 | no gain measured |
| 49:37 | legs.skates | 2 | $250 | 35:37 |
| 50:09 | scraper.width | 3 | $400 | 14:04 |
| 50:43 | legs.walk | 4 | $400 | 69:11 |
| 51:28 | scraper.push | 4 | $500 | 7:32 |
| 52:24 | crew.colonies | 5 | $500 | 15:02 |
| 53:00 | paper.zoneBonus | 2 | $500 | 14:29 |
| 53:39 | scraper.width | 4 | $500 | 18:22 |
| 54:25 | legs.permits | 4 | $500 | 30:19 |
| 54:58 | tweezers.snap | 3 | $500 | no gain measured |
| 55:36 | paper.raise | 5 | $600 | 6:41 |
| 56:21 | crew.antRate | 4 | $600 | 7:49 |
| 56:54 | crew.antRange | 2 | $600 | 12:26 |
| 57:46 | scraper.width | 5 | $600 | 25:07 |
| 58:34 | carry.hopper | 2 | $600 | 18:59 |
| 60:48 | paper.cert | 3 | $2,500 | gate |
| 61:49 | paper.tileBonus | 4 | $1,500 | 27:18 |

Median gap between purchases: 37 s in the first 30 minutes, 40 s after. Median payback of rate and value levels: 12:17.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house tool.ahead | "brush 4.70x, scraper 1.43x" | brush 4.70x, scraper 1.43x |
| steady 11 tool.ahead | "brush 5.18x, scraper 1.28x" | brush 5.18x, scraper 1.28x |
| steady 22 tool.ahead | "brush 5.09x, scraper 1.40x" | brush 5.09x, scraper 1.40x |
| steady 33 tool.ahead | "brush 4.95x, scraper 1.68x" | brush 4.95x, scraper 1.68x |
| steady 44 tool.ahead | "brush 5.28x, scraper 1.29x" | brush 5.28x, scraper 1.29x |
