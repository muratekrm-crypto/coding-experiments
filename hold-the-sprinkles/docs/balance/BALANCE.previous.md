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
| at least 8 purchases by minute 10 | 19 | 20 | 19 | 20 | 20 | met |
| at least 25 purchases by minute 30 | 48 | 49 | 48 | 48 | 49 | met |
| first tube inlet placed by about minute 20 (22:00) | 19:26 | 19:04 | 19:53 | 19:24 | 19:10 | met |
| zone 2 certificate by about minute 20 (22:00) | 19:43 | 19:16 | 20:06 | 19:44 | 19:19 | met |
| first crew placed between minutes 18 and 30 | 21:46 | 21:32 | 21:56 | 21:52 | 21:07 | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.128% | 0.131% | 0.121% | 0.126% | 0.132% | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.705% | 0.805% | 0.757% | 0.790% | 0.761% | met |
| player's own work at least 40% of removal in every 30-minute window | 59.6% (from 32 min) | 61.2% (from 31 min) | 62.1% (from 31 min) | 61.5% (from 31 min) | 61.7% (from 32 min) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 33 s | 35 s | 35 s | 34 s | 34 s | met |
| median gap between purchases 90 s or less from 0:30 | 46 s | 42 s | 44 s | 45 s | 44 s | met |
| no gap between purchases longer than 4 minutes | 2:16 | 2:49 | 2:34 | 2:49 | 2:13 | met |
| something new: median gap 8 minutes or less *(reported)* | 7:04 | 6:15 | 6:59 | 6:47 | 6:17 | met |
| something new: no gap longer than 15 minutes *(reported)* | 11:17 | 10:16 | 11:32 | 11:35 | 15:56 | not met (reported) |
| no payback under 20 s at purchase *(reported)* | 99.9 s | 99.9 s | 2:39 | 99.9 s | 99.9 s | met |
| median payback a minute or two at the start (first half hour) *(reported)* | 0-30 min: 10:57; 30-60 min: 20:33; 60-90 min: 22:59 | 0-30 min: 8:56; 30-60 min: 18:18; 60-90 min: 23:43 | 0-30 min: 8:45; 30-60 min: 15:12; 60-90 min: 41:54 | 0-30 min: 10:19; 30-60 min: 17:52; 60-90 min: n/a | 0-30 min: 10:12; 30-60 min: 16:06; 60-90 min: n/a | not met (reported) |
| no level over 3x the median payback of its half hour *(reported)* | 15 of 76 | 15 of 77 | 14 of 77 | 13 of 76 | 15 of 76 | not met (reported) |
| a new tool opens about 1.5x ahead of the old one (delivered rate) *(reported)* | brush 4.48x, scraper 1.59x | brush 5.01x, scraper 1.94x | brush 4.80x, scraper 1.79x | brush 4.93x, scraper 1.42x | brush 4.83x, scraper 1.17x | not met (reported) |
| removal rate rises from each ten-minute window to the next *(reported)* | 4.6 < 19.8 < 42.6 < 63.1 < 92.1 < 147.0 /s | 4.8 < 20.2 < 43.8 < 64.8 < 109.6 < 178.2 /s | 4.2 < 19.5 < 39.5 < 61.6 < 102.0 < 169.6 /s | 4.4 < 19.8 < 41.6 < 62.1 < 100.6 < 185.0 /s | 4.7 < 21.4 < 43.2 < 66.7 < 107.3 < 155.3 /s | met |

Why some bands are reported but not gated yet:

- Novelty: the beats from tickets, milestones and finds arrive in M4. (Purchase cadence is gated over the horizon of the run.)
- Payback: measured and shown; the tuning so far fitted purchase times. The early levels (tweezers past the brush, legs) are the known outliers; see docs/PROGRESS.md, open problems.
- Finish time, the expert and casual finish limits, the crew manager and the other policies need the whole game (M5).

## All three model players

| Model | Seed | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 3:21 | 2:50 | 19:43 | 21:46 | 43:49 | 19 / 48 | 0.128% | 0.705% | 59.6% |
| steady | 11 | 3:22 | 2:57 | 19:16 | 21:32 | 42:13 | 20 / 49 | 0.131% | 0.805% | 61.2% |
| steady | 22 | 3:45 | 3:04 | 20:06 | 21:56 | 42:33 | 19 / 48 | 0.121% | 0.757% | 62.1% |
| steady | 33 | 3:50 | 3:05 | 19:44 | 21:52 | 42:38 | 20 / 48 | 0.126% | 0.790% | 61.5% |
| steady | 44 | 3:22 | 2:57 | 19:19 | 21:07 | 38:59 | 20 / 49 | 0.132% | 0.761% | 61.7% |
| expert | house | 1:57 | 2:18 | 11:31 | 16:06 | 38:25 | 25 / 51 | 0.227% | 1.040% | 45.8% |
| expert | 11 | 1:57 | 2:19 | 11:27 | 16:19 | 37:59 | 24 / 50 | 0.226% | 1.065% | 45.9% |
| expert | 22 | 1:57 | 2:18 | 11:46 | 16:16 | 38:13 | 25 / 50 | 0.219% | 1.074% | 48.6% |
| expert | 33 | 1:57 | 2:18 | 11:32 | 16:02 | 38:07 | 25 / 51 | 0.224% | 1.072% | 46.4% |
| expert | 44 | 1:57 | 2:18 | 11:31 | 16:01 | 38:56 | 25 / 50 | 0.221% | 1.062% | 46.8% |
| casual | house | 9:26 | 5:37 | 42:30 | 45:58 | - | 12 / 34 | 0.033% | 0.212% | 73.6% |
| casual | 11 | 9:26 | 5:37 | 42:19 | 45:48 | - | 12 / 34 | 0.033% | 0.215% | 73.4% |
| casual | 22 | 9:26 | 5:38 | 42:20 | 45:50 | - | 12 / 34 | 0.033% | 0.214% | 73.4% |
| casual | 33 | 9:26 | 5:39 | 42:25 | 45:36 | - | 12 / 34 | 0.033% | 0.208% | 73.0% |
| casual | 44 | 9:26 | 5:38 | 42:28 | 46:00 | - | 12 / 34 | 0.033% | 0.207% | 73.5% |

## Reference player on the house seed, minute by minute

| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000% | 1.0 | 0.0 | 0.90 | $0.90 | tweezers | 40 | 1 | 0 | 0 |
| 2 | 0.000% | 1.6 | 0.0 | 0.60 | $1.50 | tweezers | 70 | 1 | 0 | 0 |
| 3 | 0.001% | 2.1 | 0.0 | 2.17 | $3.67 | tweezers | 70 | 1 | 0 | 0 |
| 4 | 0.001% | 1.7 | 0.0 | 1.74 | $5.41 | brush | 70 | 1 | 0 | 0 |
| 5 | 0.002% | 4.6 | 0.0 | 1.87 | $7.28 | brush | 110 | 1 | 0 | 0 |
| 10 | 0.009% | 7.0 | 0.0 | 4.77 | $31.12 | brush | 260 | 1 | 0 | 0 |
| 15 | 0.021% | 12.7 | 0.0 | 10.24 | $82.32 | brush | 260 | 1 | 0 | 0 |
| 20 | 0.047% | 27.0 | 0.0 | 21.19 | $188 | brush | 800 | 2 | 1 | 0 |
| 25 | 0.081% | 32.4 | 4.0 | 38.52 | $381 | brush | 800 | 2 | 1 | 2 |
| 30 | 0.128% | 38.0 | 10.7 | 70.73 | $735 | brush | 1200 | 2 | 2 | 2 |
| 35 | 0.184% | 40.4 | 18.5 | 141.04 | $1,440 | brush | 1200 | 2 | 2 | 3 |
| 40 | 0.249% | 43.3 | 24.0 | 169.21 | $2,286 | brush | 1200 | 3 | 2 | 4 |
| 45 | 0.322% | 39.9 | 36.9 | 241.05 | $3,491 | scraper | 1700 | 3 | 3 | 4 |
| 50 | 0.424% | 62.5 | 45.0 | 409.32 | $5,538 | scraper | 2400 | 3 | 3 | 5 |
| 55 | 0.559% | 88.5 | 52.6 | 565.68 | $8,366 | scraper | 3500 | 3 | 3 | 5 |
| 60 | 0.705% | 88.8 | 64.2 | 960.47 | $13,168 | scraper | 5000 | 3 | 4 | 6 |

## Beats on the house seed (reference player)

- 2:50 first tile finished
- 3:21 tool: pastry brush
- 12:28 system: tube inlets
- 19:43 zone 2 certified
- 21:21 crew: ants
- 29:11 zone 1 finished
- 37:05 zone 3 certified
- 43:49 tool: bench scraper
- 55:06 zone 2 finished

Gaps: median 7:04, longest 11:17. The beat list grows with tickets, milestones and finds (M4).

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
| 6:46 | paper.raise | 1 | $3.00 | 4:15 |
| 7:15 | brush.radius | 1 | $2.50 | 5:37 |
| 8:02 | carry.apron | 5 | $4.00 | 34:25 |
| 8:43 | brush.radius | 2 | $3.00 | 4:43 |
| 9:12 | paper.tileBonus | 1 | $3.00 | 5:33 |
| 9:42 | carry.funnel | 3 | $2.50 | 10:57 |
| 10:15 | brush.rate | 1 | $2.50 | 4:51 |
| 10:42 | brush.radius | 3 | $4.00 | 6:29 |
| 11:11 | brush.radius | 4 | $5.00 | 7:02 |
| 11:32 | brush.rate | 2 | $3.00 | 6:36 |
| 11:53 | brush.rate | 3 | $4.00 | 6:31 |
| 12:28 | legs.permits | 1 | $6.00 | 13:58 |
| 13:11 | carry.intake | 2 | $4.00 | 17:43 |
| 13:47 | carry.funnel | 4 | $4.00 | 7:12 |
| 14:17 | brush.radius | 5 | $10.00 | 11:21 |
| 14:54 | carry.funnel | 5 | $8.00 | no gain measured |
| 15:19 | brush.rate | 4 | $8.00 | 8:59 |
| 15:41 | legs.walk | 2 | $8.00 | 51:13 |
| 16:27 | brush.rate | 5 | $10.00 | 9:41 |
| 16:53 | carry.intake | 3 | $10.00 | 14:08 |
| 17:24 | carry.tub | 1 | $10.00 | 9:17 |
| 18:00 | carry.tub | 2 | $12.00 | 12:43 |
| 19:43 | paper.cert | 1 | $50.00 | gate |
| 21:21 | crew.ants | 1 | $50.00 | 6:57 |
| 22:33 | paper.raise | 2 | $15.00 | 2:57 |
| 22:33 | brush.radius | 6 | $15.00 | 4:19 |
| 22:58 | paper.tileBonus | 2 | $15.00 | 10:54 |
| 24:09 | crew.colonies | 1 | $50.00 | 5:43 |
| 24:57 | legs.skates | 1 | $40.00 | 63:04 |
| 25:40 | carry.intake | 4 | $40.00 | no gain measured |
| 26:27 | carry.tub | 3 | $50.00 | 30:25 |
| 27:28 | paper.raise | 3 | $60.00 | 6:57 |
| 28:26 | legs.permits | 2 | $50.00 | 37:58 |
| 28:53 | crew.antRate | 1 | $50.00 | 11:37 |
| 29:26 | paper.zoneBonus | 1 | $50.00 | 13:34 |
| 30:39 | crew.colonies | 2 | $150 | 10:58 |
| 31:52 | paper.raise | 4 | $150 | 9:19 |
| 32:54 | carry.instant | 1 | $150 | 14:35 |
| 33:54 | crew.antRate | 2 | $150 | 13:10 |
| 34:49 | crew.antRange | 1 | $150 | 19:39 |
| 37:05 | paper.cert | 2 | $400 | gate |
| 38:01 | legs.walk | 3 | $150 | 104:42 |
| 39:17 | crew.colonies | 3 | $200 | 10:48 |
| 40:25 | legs.skates | 2 | $200 | 116:08 |
| 41:21 | crew.antRate | 3 | $200 | 8:27 |
| 42:12 | paper.tileBonus | 3 | $200 | 20:33 |
| 43:00 | carry.tub | 4 | $200 | 45:15 |
| 43:49 | scraper.unlock | 1 | $200 | 4:57 |
| 44:33 | legs.permits | 3 | $200 | 52:36 |
| 45:09 | scraper.push | 1 | $200 | 32:33 |
| 45:40 | scraper.width | 1 | $200 | 27:54 |
| 46:13 | tweezers.speed | 3 | $200 | no gain measured |
| 46:49 | crew.colonies | 4 | $250 | 7:06 |
| 47:16 | paper.premium | 1 | $200 | no gain measured |
| 47:50 | scraper.push | 2 | $250 | 9:45 |
| 48:31 | scraper.push | 3 | $300 | 11:25 |
| 49:10 | scraper.width | 2 | $250 | 18:11 |
| 49:44 | carry.tub | 5 | $250 | 42:14 |
| 50:23 | carry.hopper | 1 | $250 | 45:49 |
| 50:59 | legs.walk | 4 | $300 | 160:01 |
| 51:44 | scraper.width | 3 | $300 | 18:09 |
| 52:49 | scraper.width | 4 | $400 | 29:53 |
| 53:38 | crew.antRate | 4 | $600 | 10:30 |
| 54:18 | scraper.push | 4 | $600 | 11:45 |
| 55:08 | paper.raise | 5 | $800 | 7:35 |
| 55:39 | carry.hopper | 2 | $600 | 25:03 |
| 56:25 | legs.permits | 4 | $600 | 29:38 |
| 57:00 | tweezers.snap | 3 | $600 | no gain measured |
| 57:38 | paper.premium | 2 | $600 | no gain measured |
| 58:26 | crew.colonies | 5 | $800 | 10:51 |
| 59:33 | crew.antRange | 2 | $800 | 19:20 |
| 60:15 | scraper.width | 5 | $800 | 31:00 |
| 61:01 | paper.zoneBonus | 2 | $800 | 14:58 |

Median gap between purchases: 33 s in the first 30 minutes, 46 s after. Median payback of rate and value levels: 11:45.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house share.1:00 | 0.697% | 0.705% |
| steady house player.share | 59.8% (from 32 min) | 59.6% (from 32 min) |
| steady house novelty.median | 7:00 | 7:04 |
| steady house novelty.max | 11:26 | 11:17 |
| steady house payback.start | 0-30 min: 10:57; 30-60 min: 20:34; 60-90 min: 26:10 | 0-30 min: 10:57; 30-60 min: 20:33; 60-90 min: 22:59 |
| steady house tool.ahead | "brush 4.48x, scraper 1.51x" | brush 4.48x, scraper 1.59x |
| steady house removal.rising | 4.6 < 19.8 < 42.6 < 63.0 < 90.0 < 144.7 /s | 4.6 < 19.8 < 42.6 < 63.1 < 92.1 < 147.0 /s |
| steady 11 share.1:00 | 0.806% | 0.805% |
| steady 11 player.share | 61.6% (from 29 min) | 61.2% (from 31 min) |
| steady 11 cadence.30+ | 41 s | 42 s |
| steady 11 cadence.max | 2:41 | 2:49 |
| steady 11 novelty.max | 10:09 | 10:16 |
| steady 11 payback.start | 0-30 min: 8:56; 30-60 min: 18:19; 60-90 min: 22:58 | 0-30 min: 8:56; 30-60 min: 18:18; 60-90 min: 23:43 |
| steady 11 tool.ahead | "brush 5.01x, scraper 1.97x" | brush 5.01x, scraper 1.94x |
| steady 11 removal.rising | 4.8 < 20.2 < 43.8 < 64.8 < 111.0 < 177.5 /s | 4.8 < 20.2 < 43.8 < 64.8 < 109.6 < 178.2 /s |
| steady 22 share.1:00 | 0.758% | 0.757% |
| steady 22 player.share | 61.9% (from 30 min) | 62.1% (from 31 min) |
| steady 22 cadence.30+ | 45 s | 44 s |
| steady 22 novelty.median | 6:22 | 6:59 |
| steady 22 novelty.max | 12:08 | 11:32 |
| steady 22 payback.start | 0-30 min: 8:45; 30-60 min: 16:15; 60-90 min: n/a | 0-30 min: 8:45; 30-60 min: 15:12; 60-90 min: 41:54 |
| steady 22 payback.outliers | 14 of 76 | 14 of 77 |
| steady 22 tool.ahead | "brush 4.80x, scraper 1.67x" | brush 4.80x, scraper 1.79x |
| steady 22 removal.rising | 4.2 < 19.5 < 39.5 < 61.5 < 99.7 < 172.3 /s | 4.2 < 19.5 < 39.5 < 61.6 < 102.0 < 169.6 /s |
| steady 33 share.1:00 | 0.785% | 0.790% |
| steady 33 player.share | 60.4% (from 32 min) | 61.5% (from 31 min) |
| steady 33 cadence.30+ | 42 s | 45 s |
| steady 33 cadence.max | 2:22 | 2:49 |
| steady 33 novelty.median | 7:18 | 6:47 |
| steady 33 novelty.max | 11:12 | 11:35 |
| steady 33 payback.start | 0-30 min: 10:19; 30-60 min: 18:49; 60-90 min: 40:42 | 0-30 min: 10:19; 30-60 min: 17:52; 60-90 min: n/a |
| steady 33 payback.outliers | 13 of 77 | 13 of 76 |
| steady 33 tool.ahead | "brush 4.93x, scraper 1.48x" | brush 4.93x, scraper 1.42x |
| steady 33 removal.rising | 4.4 < 19.8 < 41.6 < 62.2 < 101.8 < 181.0 /s | 4.4 < 19.8 < 41.6 < 62.1 < 100.6 < 185.0 /s |
| steady 44 share.1:00 | 0.765% | 0.761% |
| steady 44 player.share | 61.8% (from 32 min) | 61.7% (from 32 min) |
| steady 44 cadence.max | 2:12 | 2:13 |
| steady 44 novelty.median | 6:35 | 6:17 |
| steady 44 novelty.max | 15:48 | 15:56 |
| steady 44 payback.start | 0-30 min: 10:12; 30-60 min: 16:43; 60-90 min: n/a | 0-30 min: 10:12; 30-60 min: 16:06; 60-90 min: n/a |
| steady 44 payback.outliers | 13 of 76 | 15 of 76 |
| steady 44 tool.ahead | "brush 4.83x, scraper 1.17x" | brush 4.83x, scraper 1.17x |
| steady 44 removal.rising | 4.7 < 21.4 < 43.2 < 66.6 < 104.6 < 160.1 /s | 4.7 < 21.4 < 43.2 < 66.7 < 107.3 < 155.3 /s |
| expert house share.1:00 | 1.054% | 1.040% |
| expert 11 share.1:00 | 1.064% | 1.065% |
| expert 22 share.1:00 | 1.068% | 1.074% |
| expert 33 share.1:00 | 1.070% | 1.072% |
| expert 44 share.1:00 | 1.072% | 1.062% |
