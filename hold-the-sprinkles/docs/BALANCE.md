# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at 5:30:00 (the reference and the expert), 7:00:00 (the casual player) or 10:00:00 (the policies of the matrix), past the latest finish its band allows (D158).
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist.
- Two of three (D237): every player whose run depends on its coin (steady, random, saver, rusher, nocrew, manager, completionist) plays draws 0, 1, 2 of its coin on every seed, and a band judged on one seed's run is met there when at least two of that seed's three runs meet it; a band read on the seeds pooled is pooled at each draw and met when at least two of the three draws' pools meet it. The players that flip no coin (expert, casual, best, cheapest) play one run, which is every draw of theirs; a finishing band sets it against each of the reference's three runs.
- Gated bands: **all met on every seed**. A few rows are shown and fail nothing, marked *(reported)*: the reasons are under the first table.
- Read one run at a time, without the two of three and without the pools, none of the 15 reference runs meets every band: 11 miss the removal rate's rise, 8 the payback medians' rise, 4 one of the other bands (each in bold in the first table). Both ways of judging are the answers of the person who gave the brief (D216, D228, D237).
- Times are h:mm:ss, or minutes and seconds with the minutes running on past the hour: 159:39 is 2 h 39 min 39 s.
- CSV: `docs/balance/runs.csv` (one row per run), `purchases.csv` (with the reason for each), `samples.csv` (one row a minute), `policies.csv` (the matrix against the reference), `summary.csv`. The previous report is kept as `docs/balance/BALANCE.previous.md`.
- What the model players are taken to be able to do, and what was changed while tuning, are the two sections before the last.

## Reference player (steady), every seed

Each cell holds the seed's three runs, draws 0, 1, 2 in order: a run that missed the band is in bold, and the count is how many of the three met it. A band is met on a seed when two or three of its runs meet it (D237).

| Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|
| first sprinkle plucked within 10 s | 1.3 s · 1.3 s · 1.3 s (3 of 3) | 1.3 s · 1.3 s · 1.3 s (3 of 3) | 1.3 s · 1.3 s · 1.3 s (3 of 3) | 1.3 s · 1.3 s · 1.3 s (3 of 3) | 1.3 s · 1.3 s · 1.3 s (3 of 3) | met |
| first sale within 60 s | 11.1 s · 11.1 s · 11.1 s (3 of 3) | 11.1 s · 11.1 s · 11.1 s (3 of 3) | 11.1 s · 11.1 s · 11.1 s (3 of 3) | 11.1 s · 11.1 s · 11.1 s (3 of 3) | 11.1 s · 11.1 s · 11.1 s (3 of 3) | met |
| first purchase within 2 min | 12.1 s · 12.1 s · 12.1 s (3 of 3) | 12.1 s · 12.1 s · 12.1 s (3 of 3) | 12.1 s · 12.1 s · 12.1 s (3 of 3) | 12.1 s · 12.1 s · 12.1 s (3 of 3) | 12.1 s · 12.1 s · 12.1 s (3 of 3) | met |
| the brush within 5 min | 3:03 · 3:17 · 2:58 (3 of 3) | 3:03 · 2:58 · 3:03 (3 of 3) | 3:03 · 2:56 · 3:03 (3 of 3) | 3:17 · 3:03 · 2:55 (3 of 3) | 3:03 · 3:03 · 3:03 (3 of 3) | met |
| first tile finished within 6 min | 2:33 · 2:41 · 2:30 (3 of 3) | 2:33 · 2:30 · 2:33 (3 of 3) | 2:33 · 2:35 · 2:33 (3 of 3) | 2:42 · 2:34 · 2:35 (3 of 3) | 2:33 · 2:33 · 2:33 (3 of 3) | met |
| at least 8 purchases by minute 10 | 21 · 21 · 20 (3 of 3) | 21 · 21 · 20 (3 of 3) | 20 · 20 · 20 (3 of 3) | 20 · 21 · 20 (3 of 3) | 20 · 20 · 20 (3 of 3) | met |
| at least 25 purchases by minute 30 | 50 · 50 · 49 (3 of 3) | 51 · 50 · 50 (3 of 3) | 49 · 50 · 50 (3 of 3) | 50 · 50 · 50 (3 of 3) | 50 · 50 · 51 (3 of 3) | met |
| first tube inlet placed by about minute 20 (22:00) | 18:55 · 19:11 · 13:59 (3 of 3) | 18:45 · 18:34 · 18:48 (3 of 3) | 18:49 · 19:26 · 19:00 (3 of 3) | 14:50 · 14:45 · 19:22 (3 of 3) | 18:50 · 19:05 · 19:16 (3 of 3) | met |
| zone 2 certificate by about minute 20 (22:00) | 19:16 · 19:19 · 18:58 (3 of 3) | 18:54 · 18:45 · 18:59 (3 of 3) | 18:55 · 18:40 · 19:17 (3 of 3) | 19:13 · 18:25 · 19:32 (3 of 3) | 18:59 · 18:37 · 18:43 (3 of 3) | met |
| first crew placed between minutes 18 and 30 | 21:31 · 21:38 · 21:50 (3 of 3) | 20:59 · 20:23 · 20:50 (3 of 3) | 21:26 · 21:45 · 21:25 (3 of 3) | 20:23 · 20:26 · 20:48 (3 of 3) | 20:58 · 20:19 · 20:28 (3 of 3) | met |
| share removed at 0:30 between 0.1% and 0.3% | 0.149% · 0.148% · 0.145% (3 of 3) | 0.152% · 0.154% · 0.150% (3 of 3) | 0.144% · 0.137% · 0.142% (3 of 3) | 0.153% · 0.151% · 0.149% (3 of 3) | 0.143% · 0.142% · 0.143% (3 of 3) | met |
| share removed at 1:00 between 0.6% and 1.6% | 0.947% · 0.959% · 0.893% (3 of 3) | 0.958% · 0.937% · 0.909% (3 of 3) | 0.848% · 0.885% · 0.931% (3 of 3) | 0.966% · 0.989% · 0.956% (3 of 3) | 0.876% · 0.877% · 0.875% (3 of 3) | met |
| share removed at 2:00 between 4% and 10% | 7.652% · 7.522% · 7.178% (3 of 3) | 8.520% · 8.042% · 8.310% (3 of 3) | 6.928% · 7.731% · 7.485% (3 of 3) | 8.546% · 9.085% · 8.190% (3 of 3) | 7.176% · 7.296% · 7.864% (3 of 3) | met |
| share removed at 3:00 between 18% and 34% | 28.330% · 27.882% · 26.894% (3 of 3) | 30.419% · 29.983% · 30.235% (3 of 3) | 26.970% · 29.160% · 28.713% (3 of 3) | 29.201% · 32.562% · 29.352% (3 of 3) | 27.189% · 26.476% · 29.619% (3 of 3) | met |
| share removed at 4:00 between 55% and 80% | 75.429% · 75.996% · 74.081% (3 of 3) | 79.932% · 79.983% · 78.081% (3 of 3) | 72.851% · 75.972% · 76.370% (3 of 3) | 78.683% · **84.295%** · 77.288% (2 of 3) | 71.210% · 70.195% · 75.302% (3 of 3) | met |
| the finish (the bell) between 4:15 and 5:00 | 4:21:54 · 4:21:41 · 4:22:57 (3 of 3) | 4:17:07 · 4:18:09 · 4:20:01 (3 of 3) | 4:23:08 · 4:21:16 · 4:20:29 (3 of 3) | 4:19:32 · **4:14:58** · 4:19:24 (2 of 3) | 4:25:08 · 4:26:07 · 4:21:48 (3 of 3) | met |
| player's own work at least 40% of all sprinkles removed (crew and small moments included) in every 30-minute window | 55.8% (from 23 min) · 59.1% (from 171 min) · 59.8% (from 28 min) (3 of 3) | 58.0% (from 23 min) · 58.4% (from 26 min) · 55.6% (from 26 min) (3 of 3) | 58.2% (from 26 min) · 59.1% (from 27 min) · 60.6% (from 170 min) (3 of 3) | 60.5% (from 108 min) · 60.1% (from 25 min) · 60.1% (from 25 min) (3 of 3) | 58.7% (from 27 min) · 60.6% (from 190 min) · 57.4% (from 28 min) (3 of 3) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 33 s · 32 s · 32 s (3 of 3) | 34 s · 34 s · 34 s (3 of 3) | 34 s · 35 s · 35 s (3 of 3) | 33 s · 30 s · 32 s (3 of 3) | 33 s · 33 s · 31 s (3 of 3) | met |
| median gap between purchases 90 s or less from 0:30 to 3:00 | 55 s · 50 s · 55 s (3 of 3) | 53 s · 53 s · 55 s (3 of 3) | 57 s · 52 s · 50 s (3 of 3) | 51 s · 52 s · 53 s (3 of 3) | 55 s · 56 s · 53 s (3 of 3) | met |
| median gap between purchases 120 s or less from 3:00 until the catalog is bought out | 109 s · 76 s · 113 s (3 of 3) | 101 s · 116 s · 115 s (3 of 3) | 89 s · **123 s** · 113 s (2 of 3) | 90 s · 106 s · 101 s (3 of 3) | 117 s · 110 s · 117 s (3 of 3) | met |
| longest gap between purchases until the catalog is bought out (shown; the 4-minute ceiling is held by the best-payback policy) *(reported)* | 3:58 · **4:29** · **4:15** (1 of 3) | 3:49 · 3:30 · 3:16 (3 of 3) | 3:41 · 3:46 · **5:03** (2 of 3) | **4:00** · **5:05** · **4:05** (0 of 3) | **4:27** · 3:42 · 3:48 (2 of 3) | not met on house, 33 (reported) |
| the catalog bought out, the last purchase between 75% and 92% of the donut | 231 of 231 levels; the last at 4:07:35, 84.065% · 231 of 231 levels; the last at 4:06:26, 81.763% · 231 of 231 levels; the last at 4:09:38, 83.641% (3 of 3) | 231 of 231 levels; the last at 4:02:03, 81.879% · 231 of 231 levels; the last at 4:01:17, 81.412% · 231 of 231 levels; the last at 4:07:15, 87.070% (3 of 3) | 231 of 231 levels; the last at 4:08:38, 83.333% · 231 of 231 levels; the last at 4:07:08, 82.872% · 231 of 231 levels; the last at 4:04:44, 82.113% (3 of 3) | 231 of 231 levels; the last at 4:04:50, 83.773% · 231 of 231 levels; the last at 4:00:17, 84.751% · 231 of 231 levels; the last at 4:04:39, 82.493% (3 of 3) | 231 of 231 levels; the last at 4:11:00, 83.852% · 231 of 231 levels; the last at 4:12:42, 83.551% · 231 of 231 levels; the last at 4:07:54, 83.277% (3 of 3) | met |
| something new: median gap 8 minutes or less | 4:58 · 5:15 · 4:53 (3 of 3) | 4:59 · 5:04 · 5:14 (3 of 3) | 4:58 · 5:13 · 4:45 (3 of 3) | 5:27 · 4:53 · 4:42 (3 of 3) | 5:32 · 4:41 · 4:50 (3 of 3) | met |
| something new: no gap longer than 15 minutes | 13:59 · 12:13 · 13:47 (3 of 3) | 14:35 · 14:32 · 12:58 (3 of 3) | 12:51 · 12:53 · 13:29 (3 of 3) | 12:42 · 13:06 · 12:51 (3 of 3) | 12:14 · 12:48 · 12:29 (3 of 3) | met |
| a milestone at least every 15 minutes until the countdown (the shortest gap shown beside) | longest 11:54 (300,000 to 500,000, 1:00:16 to 1:12:09); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 12:28 (300,000 to 500,000, 0:59:55 to 1:12:24); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 12:03 (20% to 25%, 2:44:00 to 2:56:02); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) | longest 11:45 (20% to 25%, 2:37:44 to 2:49:29); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:04 (100,000 to 200,000, 0:40:56 to 0:53:00); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 11:52 (100,000 to 200,000, 0:41:54 to 0:53:46); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) | longest 13:26 (100,000 to 200,000, 0:42:26 to 0:55:52); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:03 (100,000 to 200,000, 0:42:23 to 0:54:26); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 11:59 (20% to 25%, 2:41:33 to 2:53:31); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) | longest 12:42 (16% to 20%, 2:28:14 to 2:40:56); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 12:15 (16% to 20%, 2:23:28 to 2:35:43); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:01 (16% to 20%, 2:27:57 to 2:39:59); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) | longest 12:14 (50% to 60%, 3:35:31 to 3:47:45); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 12:05 (300,000 to 500,000, 1:01:23 to 1:13:28); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 12:38 (16% to 20%, 2:28:33 to 2:41:11); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) | met |
| no gap under 5 minutes until the countdown where a threshold was chosen for the curve (the brief's own 1-2-5 rungs and tenths may come faster) | shortest 6:13 (1,250,000 to 1,500,000, 1:37:05 to 1:43:18) · shortest 5:52 (40% to 45%, 3:20:33 to 3:26:25) · shortest 6:25 (40% to 45%, 3:21:21 to 3:27:46) (3 of 3) | shortest 6:30 (1,250,000 to 1,500,000, 1:34:04 to 1:40:34) · shortest 6:44 (1,250,000 to 1,500,000, 1:35:37 to 1:42:21) · shortest 6:21 (1,250,000 to 1,500,000, 1:33:55 to 1:40:15) (3 of 3) | shortest 6:04 (40% to 45%, 3:22:04 to 3:28:08) · shortest 6:25 (40% to 45%, 3:18:41 to 3:25:06) · shortest 6:19 (1,250,000 to 1,500,000, 1:37:32 to 1:43:52) (3 of 3) | shortest 6:21 (1,250,000 to 1,500,000, 1:33:58 to 1:40:19) · shortest 6:36 (40% to 45%, 3:12:20 to 3:18:55) · shortest 6:30 (40% to 45%, 3:18:13 to 3:24:43) (3 of 3) | shortest 6:01 (35% to 40%, 3:14:20 to 3:20:21) · shortest 6:36 (1,250,000 to 1,500,000, 1:37:49 to 1:44:24) · shortest 6:38 (500,000 to 700,000, 1:11:28 to 1:18:07) (3 of 3) | met |
| no payback under 20 s at purchase | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 44.6 s · 94.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | met |
| median payback a minute or two at the start (first 5 minutes) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · **4:07** · 97.4 s (2 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | met |
| median payback rises smoothly by half hour (none more than a fifth below the highest before it), to no more than about 40 minutes (at most 44), on this seed alone (shown: the matrix gates the five seeds pooled, D216) *(reported)* | **0-30: 7:27; 30-60: 13:41; 60-90: 18:54; 90-120: 19:45; 120-150: 35:16; 150-180: 27:21; 180-210: 28:31; 210-240: 41:31** · **0-30: 7:34; 30-60: 12:09; 60-90: 23:36; 90-120: 16:43; 120-150: 32:52; 150-180: 36:55; 180-210: 27:55; 210-240: 39:30** · 0-30: 6:44; 30-60: 13:06; 60-90: 20:02; 90-120: 19:43; 120-150: 33:13; 150-180: 37:17; 180-210: 30:34; 210-240: 42:36 (1 of 3) | **0-30: 6:57; 30-60: 14:01; 60-90: 19:23; 90-120: 18:47; 120-150: 34:22; 150-180: 42:41; 180-210: 51:48; 210-240: 39:16** · 0-30: 8:12; 30-60: 12:39; 60-90: 20:25; 90-120: 18:49; 120-150: 35:00; 150-180: 39:56; 180-210: 42:12; 210-240: 37:24 · **0-30: 7:30; 30-60: 14:55; 60-90: 23:12; 90-120: 19:35; 120-150: 33:00; 150-180: 40:19; 180-210: 45:43; 210-240: 39:46** (1 of 3) | **0-30: 6:43; 30-60: 12:28; 60-90: 17:46; 90-120: 15:53; 120-150: 30:45; 150-180: 34:42; 180-210: 26:09; 210-240: 40:26** · **0-30: 7:11; 30-60: 15:12; 60-90: 22:30; 90-120: 18:36; 120-150: 33:33; 150-180: 37:36; 180-210: 44:28; 210-240: 45:06** · 0-30: 7:03; 30-60: 13:34; 60-90: 21:30; 90-120: 22:18; 120-150: 34:42; 150-180: 29:57; 180-210: 40:10; 210-240: 40:42 (1 of 3) | 0-30: 7:16; 30-60: 14:01; 60-90: 21:21; 90-120: 21:05; 120-150: 39:30; 150-180: 37:57; 180-210: 43:53; 210-240: 40:59 · **0-30: 6:57; 30-60: 13:21; 60-90: 20:46; 90-120: 21:52; 120-150: 22:38; 150-180: 44:50; 180-210: 45:29; 210-240: 34:38** · **0-30: 8:01; 30-60: 13:29; 60-90: 21:16; 90-120: 19:03; 120-150: 34:15; 150-180: 43:27; 180-210: 33:51; 210-240: 39:50** (1 of 3) | 0-30: 7:19; 30-60: 13:29; 60-90: 20:04; 90-120: 19:22; 120-150: 34:37; 150-180: 38:36; 180-210: 39:36; 210-240: 39:20 · 0-30: 6:38; 30-60: 11:22; 60-90: 20:32; 90-120: 20:04; 120-150: 31:38; 150-180: 32:25; 180-210: 42:03; 210-240: 43:56 · 0-30: 6:43; 30-60: 13:08; 60-90: 21:17; 90-120: 19:14; 120-150: 29:01; 150-180: 36:56; 180-210: 36:07; 210-240: 43:44 (3 of 3) | not met on house, 11, 22, 33 (reported) |
| no level over 3x the median payback of its half hour | **1 of 123: crew.postCount 2 at 159:39 3.2x** · 0 of 124 · 0 of 123 (2 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | 0 of 125 · 0 of 123 · 0 of 123 (3 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | met |
| levels whose worth is the player's own time (friction, the hookup) are not judged by payback; their card shows the seconds a minute they save (bought; chosen and random-fifth buys; saved at purchase) *(reported)* | 41 bought, 36 chosen, 5 random; saving 0.2 s to 4.0 s a minute, median 1.5 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 4.8 s a minute, median 1.5 s · 41 bought, 34 chosen, 7 random; saving 0.1 s to 3.9 s a minute, median 1.4 s (3 of 3) | 41 bought, 29 chosen, 12 random; saving 0.4 s to 4.6 s a minute, median 1.3 s · 41 bought, 29 chosen, 12 random; saving 0.1 s to 4.0 s a minute, median 1.6 s · 41 bought, 33 chosen, 8 random; saving 0.1 s to 3.9 s a minute, median 1.4 s (3 of 3) | 41 bought, 30 chosen, 11 random; saving 0.0 s to 3.9 s a minute, median 1.4 s · 41 bought, 27 chosen, 14 random; saving 0.0 s to 5.7 s a minute, median 1.5 s · 41 bought, 29 chosen, 12 random; saving 0.1 s to 4.3 s a minute, median 1.6 s (3 of 3) | 41 bought, 32 chosen, 9 random; saving 0.2 s to 4.0 s a minute, median 1.3 s · 41 bought, 31 chosen, 10 random; saving 0.2 s to 5.1 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.3 s to 4.0 s a minute, median 1.2 s (3 of 3) | 41 bought, 29 chosen, 12 random; saving 0.2 s to 4.7 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.0 s to 5.1 s a minute, median 1.4 s · 41 bought, 34 chosen, 7 random; saving 0.2 s to 5.0 s a minute, median 1.2 s (3 of 3) | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 12 bought: tweezers.speed 3 at 47:47 (random), paper.premium 1 at 50:14 (random), paper.premium 2 at 59:20 (random), tweezers.speed 4 at 60:33 (random), tweezers.speed 5 at 83:45 (random), tweezers.multi 1 at 93:39 (random), paper.premium 3 at 114:10 (random), paper.premium 4 at 116:23 (random), tweezers.multi 2 at 134:07 (random), tweezers.multi 3 at 168:15 (random), tweezers.speed 6 at 173:15 (random), paper.premium 5 at 173:15 (random) · 11 bought: tweezers.speed 3 at 36:56 (random), tweezers.speed 4 at 68:52 (random), paper.premium 1 at 71:32 (random), paper.premium 2 at 80:33 (random), paper.premium 3 at 82:04 (random), paper.premium 4 at 108:30 (random), tweezers.multi 1 at 108:30 (random), paper.premium 5 at 118:32 (random), tweezers.multi 2 at 178:26 (random), tweezers.speed 5 at 180:42 (random), tweezers.speed 6 at 190:54 (random) · 12 bought: tweezers.speed 3 at 40:55 (random), paper.premium 1 at 44:52 (random), paper.premium 2 at 55:09 (random), paper.premium 3 at 68:43 (random), tweezers.speed 4 at 84:39 (random), tweezers.speed 5 at 84:39 (random), tweezers.multi 1 at 86:36 (random), tweezers.multi 2 at 93:52 (random), tweezers.speed 6 at 97:11 (random), paper.premium 4 at 145:32 (random), tweezers.multi 3 at 165:36 (random), paper.premium 5 at 165:36 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 88:31 (random), tweezers.speed 4 at 91:21 (random), paper.premium 1 at 91:51 (random), paper.premium 2 at 92:46 (random), tweezers.speed 5 at 104:17 (random), tweezers.multi 1 at 116:06 (random), tweezers.speed 6 at 147:12 (random), paper.premium 3 at 150:21 (random), tweezers.multi 2 at 159:19 (random), tweezers.multi 3 at 161:11 (random), paper.premium 4 at 164:52 (random), paper.premium 5 at 176:08 (random) · 12 bought: tweezers.speed 3 at 37:01 (random), paper.premium 1 at 52:42 (random), paper.premium 2 at 63:21 (random), tweezers.speed 4 at 71:15 (random), tweezers.speed 5 at 78:44 (random), paper.premium 3 at 85:13 (random), tweezers.multi 1 at 90:39 (random), paper.premium 4 at 104:21 (random), paper.premium 5 at 110:11 (random), tweezers.speed 6 at 110:50 (random), tweezers.multi 2 at 147:49 (random), tweezers.multi 3 at 147:49 (random) · 12 bought: tweezers.speed 3 at 48:18 (random), paper.premium 1 at 50:05 (random), paper.premium 2 at 83:48 (random), paper.premium 3 at 105:40 (random), tweezers.speed 4 at 105:40 (random), paper.premium 4 at 108:56 (random), tweezers.speed 5 at 116:43 (random), tweezers.multi 1 at 117:13 (random), tweezers.multi 2 at 118:50 (random), paper.premium 5 at 122:30 (random), tweezers.multi 3 at 133:26 (random), tweezers.speed 6 at 145:51 (random) (3 of 3) | 10 bought: tweezers.speed 3 at 39:31 (random), paper.premium 1 at 39:54 (random), paper.premium 2 at 60:07 (random), tweezers.speed 4 at 66:56 (random), tweezers.multi 1 at 73:23 (random), tweezers.multi 2 at 81:00 (random), tweezers.multi 3 at 103:54 (random), paper.premium 3 at 118:43 (random), paper.premium 4 at 118:43 (random), paper.premium 5 at 133:22 (random) · 12 bought: tweezers.speed 3 at 48:46 (random), paper.premium 1 at 53:51 (random), paper.premium 2 at 55:59 (random), tweezers.speed 4 at 74:37 (random), tweezers.speed 5 at 83:38 (random), paper.premium 3 at 90:10 (random), paper.premium 4 at 90:40 (random), tweezers.speed 6 at 98:55 (random), tweezers.multi 1 at 101:48 (random), tweezers.multi 2 at 109:57 (random), paper.premium 5 at 120:43 (random), tweezers.multi 3 at 121:13 (random) · 12 bought: tweezers.speed 3 at 38:05 (random), paper.premium 1 at 54:50 (random), paper.premium 2 at 63:15 (random), tweezers.speed 4 at 78:13 (random), paper.premium 3 at 86:09 (random), tweezers.multi 1 at 98:05 (random), tweezers.multi 2 at 107:30 (random), tweezers.speed 5 at 117:59 (random), tweezers.multi 3 at 133:36 (random), tweezers.speed 6 at 157:48 (random), paper.premium 4 at 159:31 (random), paper.premium 5 at 166:50 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 40:18 (random), paper.premium 1 at 43:24 (random), paper.premium 2 at 58:41 (random), tweezers.speed 4 at 62:30 (random), paper.premium 3 at 74:05 (random), tweezers.multi 1 at 89:04 (random), paper.premium 4 at 92:41 (random), tweezers.speed 5 at 95:33 (random), tweezers.multi 2 at 98:05 (random), tweezers.speed 6 at 109:37 (random), tweezers.multi 3 at 110:08 (random), paper.premium 5 at 116:52 (random) · 12 bought: tweezers.speed 3 at 44:47 (random), paper.premium 1 at 45:45 (random), paper.premium 2 at 55:05 (random), paper.premium 3 at 91:12 (random), paper.premium 4 at 92:18 (random), tweezers.speed 4 at 93:34 (random), tweezers.multi 1 at 93:34 (random), tweezers.multi 2 at 95:19 (random), tweezers.speed 5 at 109:03 (random), paper.premium 5 at 144:17 (random), tweezers.speed 6 at 148:41 (random), tweezers.multi 3 at 159:09 (random) · 12 bought: tweezers.speed 3 at 82:51 (random), paper.premium 1 at 87:39 (random), paper.premium 2 at 87:39 (random), tweezers.speed 4 at 89:12 (random), tweezers.multi 1 at 91:11 (random), tweezers.multi 2 at 101:42 (random), tweezers.speed 5 at 109:35 (random), paper.premium 3 at 147:58 (random), paper.premium 4 at 158:41 (random), paper.premium 5 at 169:45 (random), tweezers.multi 3 at 169:45 (random), tweezers.speed 6 at 169:45 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 36:01 (random), paper.premium 1 at 47:26 (random), paper.premium 2 at 60:14 (random), tweezers.speed 4 at 81:34 (random), tweezers.multi 1 at 93:15 (random), tweezers.multi 2 at 96:14 (random), tweezers.speed 5 at 97:08 (random), paper.premium 3 at 97:42 (random), tweezers.speed 6 at 100:52 (random), tweezers.multi 3 at 111:21 (random), paper.premium 4 at 128:24 (random), paper.premium 5 at 129:15 (random) · 12 bought: tweezers.speed 3 at 48:00 (random), paper.premium 1 at 55:04 (random), paper.premium 2 at 81:39 (random), tweezers.speed 4 at 83:22 (random), tweezers.speed 5 at 92:12 (random), tweezers.multi 1 at 92:42 (random), paper.premium 3 at 99:05 (random), tweezers.multi 2 at 103:03 (random), paper.premium 4 at 106:43 (random), paper.premium 5 at 109:25 (random), tweezers.speed 6 at 113:45 (random), tweezers.multi 3 at 117:47 (random) · 12 bought: tweezers.speed 3 at 45:50 (random), paper.premium 1 at 79:40 (random), tweezers.speed 4 at 84:52 (random), paper.premium 2 at 85:22 (random), paper.premium 3 at 85:22 (random), tweezers.speed 5 at 86:57 (random), paper.premium 4 at 92:30 (random), paper.premium 5 at 98:03 (random), tweezers.speed 6 at 106:05 (random), tweezers.multi 1 at 107:39 (random), tweezers.multi 2 at 108:10 (random), tweezers.multi 3 at 111:09 (random) (3 of 3) | met |
| a new tool opens about 1.5 times ahead of the tool in use: its work rate as it opens against the old tool's with the levels owned then (the fan: with the Glazier against the Glazier alone), at least 1.35 | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.81x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x (3 of 3) | met |
| never behind it in play: what the new tool takes a second at work in the 5 minutes after the minute it opens in, against the old tool in the 5 before, at least 1 (each at work 30 s or more) | brush 3.21x, scraper 1.83x, vac 1.85x, Glazier 1.37x, fan with the Glazier 2.13x · brush 3.24x, scraper 1.96x, vac 2.06x, Glazier 1.38x, fan with the Glazier 1.60x · brush 3.15x, scraper 2.14x, vac 1.72x, Glazier 1.36x, fan with the Glazier 1.97x (3 of 3) | brush 3.23x, scraper 2.02x, vac 1.54x, Glazier 1.34x, fan with the Glazier 2.02x · brush 3.31x, scraper 2.04x, vac 1.57x, Glazier 1.26x, fan with the Glazier 1.75x · brush 3.17x, scraper 1.58x, vac 1.39x, Glazier 1.34x, fan with the Glazier 1.46x (3 of 3) | brush 3.27x, scraper 1.92x, vac 1.55x, Glazier 1.47x, fan with the Glazier 2.23x · brush 3.14x, scraper 2.07x, vac 1.41x, Glazier 1.34x, fan with the Glazier 1.45x · brush 3.12x, scraper 2.20x, vac 1.90x, Glazier 1.38x, fan with the Glazier 1.90x (3 of 3) | brush 3.19x, scraper 1.95x, vac 1.45x, Glazier 1.49x, fan with the Glazier 1.78x · brush 3.28x, scraper 1.90x, vac 1.51x, Glazier 1.62x, fan with the Glazier 1.56x · brush 3.35x, scraper 2.20x, vac 1.60x, Glazier 1.38x, fan with the Glazier 1.85x (3 of 3) | brush 3.27x, scraper 1.83x, vac 1.46x, Glazier 1.38x, fan with the Glazier 2.01x · brush 3.22x, scraper 1.80x, vac 1.92x, Glazier 1.26x, fan with the Glazier 1.70x · brush 3.11x, scraper 1.78x, vac 1.40x, Glazier 1.39x, fan with the Glazier 1.88x (3 of 3) | met |
| the player's own removal a second of the shift, 5 minutes from two minutes after an opening against the 5 before, at least 1.35 (D36's reading: those minutes hold the shopping, the map and the first trips as well, and chance moves it by a fifth either way) *(reported)* | **brush 3.88x, scraper 1.29x, vac 1.98x, Glazier 1.18x, fan with the Glazier 1.29x** · **brush 3.97x, scraper 1.76x, vac 2.26x, Glazier 1.52x, fan with the Glazier 1.13x** · **brush 4.60x, scraper 1.68x, vac 1.94x, Glazier 1.07x, fan with the Glazier 2.01x** (0 of 3) | **brush 3.93x, scraper 1.77x, vac 1.68x, Glazier 1.18x, fan with the Glazier 1.39x** · **brush 4.78x, scraper 1.58x, vac 1.79x, Glazier 1.16x, fan with the Glazier 1.12x** · **brush 3.95x, scraper 1.25x, vac 1.56x, Glazier 1.42x, fan with the Glazier 1.22x** (0 of 3) | brush 3.93x, scraper 1.56x, vac 1.66x, Glazier 1.41x, fan with the Glazier 1.52x · **brush 4.36x, scraper 1.98x, vac 1.50x, Glazier 1.27x, fan with the Glazier 1.11x** · brush 3.92x, scraper 1.83x, vac 1.84x, Glazier 1.40x, fan with the Glazier 1.44x (2 of 3) | **brush 4.11x, scraper 1.82x, vac 1.50x, Glazier 2.44x, fan with the Glazier 0.93x** · **brush 3.91x, scraper 1.76x, vac 1.70x, Glazier 1.62x, fan with the Glazier 0.76x** · **brush 4.41x, scraper 1.76x, vac 1.52x, Glazier 1.42x, fan with the Glazier 1.33x** (0 of 3) | **brush 4.03x, scraper 1.48x, vac 0.92x, Glazier 1.37x, fan with the Glazier 1.24x** · **brush 3.95x, scraper 1.47x, vac 2.13x, Glazier 2.08x, fan with the Glazier 0.98x** · **brush 3.91x, scraper 1.37x, vac 1.61x, Glazier 1.29x, fan with the Glazier 1.20x** (0 of 3) | not met on house, 11, 33, 44 (reported) |
| removal rate rises from each ten-minute window to the next until Last Call, on this seed alone (shown: the matrix gates the five seeds pooled, D228) *(reported)* | 5 < 21 < 52 < 72 < 129 < 217 < 278 < 380 < 543 < 579 < 706 < 1024 < 1220 < 1441 < 1691 < 1753 < 1973 < 2750 < 2918 < 3517 < 3828 < 4321 < 4597 < 5480 < 6018 < 6491 /s · **5 < 21 < 52 < 67 < 140 < 218 < 272 < 383 < 565 < 580 < 747 < 889 < 1172 < 1328 < 1724 > 1689 < 2318 < 2429 < 3042 < 3171 < 4256 > 4002 < 4889 < 5832 < 6088 > 5844 /s** · **5 < 21 < 50 < 69 < 131 < 192 < 269 < 433 < 500 < 570 < 649 < 870 < 1254 < 1374 < 1628 < 1665 < 2068 < 2334 < 3010 < 3408 < 4023 > 3616 < 5145 < 5505 > 5134 < 7633 /s** (1 of 3) | 5 < 22 < 53 < 70 < 140 < 211 < 327 < 493 < 559 < 576 < 853 < 1151 < 1370 < 1415 < 1690 < 2080 < 2205 < 2706 < 3113 < 3819 < 3860 < 4770 < 4993 < 5370 < 7293 /s · **5 < 23 < 52 < 76 < 129 < 205 < 285 < 429 < 567 < 594 < 745 < 1099 < 1251 < 1502 < 1618 < 1806 < 2430 < 2882 < 3296 < 3723 > 3672 < 4920 < 5311 > 5259 < 7391 /s** · **5 < 22 < 52 < 73 < 118 < 207 < 348 < 491 < 524 < 635 < 788 < 1089 < 1400 < 1643 > 1515 < 2071 < 2368 < 2483 < 3254 < 3482 < 3513 < 4532 < 4891 < 5382 < 6353 /s** (1 of 3) | **5 < 22 < 49 < 68 < 109 < 193 < 259 < 432 < 525 > 499 < 663 < 806 < 1073 < 1381 < 1743 > 1593 < 2176 < 2528 < 2600 < 3531 < 4043 > 3573 < 4803 < 5474 < 6496 < 7021 /s** · **5 < 20 < 47 < 70 < 125 < 197 < 293 < 444 < 541 < 584 < 697 < 1025 < 1262 < 1472 < 1610 < 1874 < 2312 < 2690 > 2675 < 3469 < 3901 < 4106 < 4962 < 5397 < 5929 /s** · **5 < 22 < 47 < 68 < 127 < 218 < 287 < 361 < 548 < 567 < 703 < 965 < 1309 < 1425 < 1735 < 1767 < 2158 < 2722 < 2757 < 3601 < 3896 > 3776 < 5018 < 5907 < 6420 /s** (0 of 3) | **5 < 24 < 51 < 69 < 128 < 229 < 323 < 472 < 544 < 624 < 928 < 1078 < 1251 > 1249 < 1560 < 1750 < 2292 < 2714 < 2968 < 3854 > 3701 < 4751 < 4997 < 5637 < 6822 /s** · 5 < 25 < 49 < 72 < 136 < 231 < 307 < 500 < 602 < 670 < 975 < 1185 < 1410 < 1590 < 1699 < 2099 < 2590 < 2903 < 3112 < 3726 < 3834 < 5223 < 5403 < 5788 < 6777 /s · 5 < 20 < 54 < 69 < 133 < 220 < 308 < 446 < 519 < 568 < 805 < 1141 < 1203 < 1505 < 1719 < 1763 < 2180 < 2710 < 2827 < 3475 < 3664 < 4182 < 5105 < 5845 < 7110 /s (2 of 3) | **5 < 22 < 48 < 65 < 120 < 199 < 300 < 373 < 516 < 550 < 635 < 924 < 1081 < 1318 < 1735 < 1741 < 2282 < 2322 < 2859 < 3619 < 3676 > 3217 < 5233 > 4446 < 6058 < 7195 /s** · **5 < 22 < 47 < 66 < 117 < 202 < 286 < 378 < 539 < 546 < 688 < 924 < 1116 < 1330 < 1472 < 1687 < 2062 < 2376 < 3019 < 3300 < 3476 > 3244 < 4715 < 5137 < 5387 < 7421 /s** · **5 < 22 < 48 < 70 < 125 < 189 < 310 < 489 < 569 < 603 < 706 < 982 < 1310 < 1481 < 1678 > 1616 < 2457 < 2849 < 2945 < 3470 > 3383 > 3342 < 5094 < 5684 < 5718 < 6875 /s** (0 of 3) | not met on house, 11, 22, 44 (reported) |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 36 by 261:54, one every 6:40; 40 done · 36 by 261:41, one every 6:39; 40 done · 36 by 262:57, one every 6:42; 40 done (3 of 3) | 36 by 257:07, one every 6:32; 40 done · 36 by 258:09, one every 6:31; 40 done · 36 by 260:01, one every 6:35; 40 done (3 of 3) | 36 by 263:08, one every 6:43; 40 done · 36 by 261:16, one every 6:38; 40 done · 36 by 260:29, one every 6:39; 40 done (3 of 3) | 36 by 259:32, one every 6:35; 40 done · 36 by 254:58, one every 6:26; 40 done · 36 by 259:24, one every 6:36; 40 done (3 of 3) | 36 by 265:08, one every 6:46; 40 done · 36 by 266:07, one every 6:48; 40 done · 36 by 261:48, one every 6:40; 40 done (3 of 3) | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run) | 24 by 261:54, one every 10:55 · 22 by 261:41, one every 11:54 · **21 by 262:57, one every 12:31** (2 of 3) | 25 by 257:07, one every 10:17 · 24 by 258:09, one every 10:45 · 25 by 260:01, one every 10:24 (3 of 3) | 22 by 263:08, one every 11:58 · 24 by 261:16, one every 10:53 · 25 by 260:29, one every 10:25 (3 of 3) | 22 by 259:32, one every 11:48 · 24 by 254:58, one every 10:37 · 23 by 259:24, one every 11:17 (3 of 3) | 25 by 265:08, one every 10:36 · 23 by 266:07, one every 11:34 · 22 by 261:48, one every 11:54 (3 of 3) | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 11:50 · longest gap 10:10 · longest gap 7:36 (3 of 3) | longest gap 8:00 · longest gap 9:54 · longest gap 7:53 (3 of 3) | longest gap 10:13 · longest gap 11:16 · longest gap 7:42 (3 of 3) | longest gap 9:09 · longest gap 9:14 · longest gap 9:19 (3 of 3) | longest gap 7:54 · longest gap 10:55 · longest gap 7:41 (3 of 3) | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 11:50 · longest gap 11:32 · longest gap 12:03 (3 of 3) | longest gap 11:45 · longest gap 11:05 · longest gap 11:32 (3 of 3) | longest gap 10:16 · longest gap 11:18 · longest gap 10:32 (3 of 3) | longest gap 11:02 · longest gap 12:15 · longest gap 11:49 (3 of 3) | longest gap 11:18 · longest gap 11:27 · longest gap 11:47 (3 of 3) | met |
| the reference earns about two thirds to three quarters of a complete run's 228 stars (over the whole run) | 161 by 261:54 (71%); 16 perks taken · 157 by 261:41 (69%); 16 perks taken · 155 by 262:57 (68%); 15 perks taken (3 of 3) | 164 by 257:07 (72%); 16 perks taken · 161 by 258:09 (71%); 16 perks taken · 164 by 260:01 (72%); 16 perks taken (3 of 3) | 158 by 263:08 (69%); 16 perks taken · 162 by 261:16 (71%); 16 perks taken · 164 by 260:29 (72%); 16 perks taken (3 of 3) | 157 by 259:32 (69%); 16 perks taken · 161 by 254:58 (71%); 16 perks taken · 159 by 259:24 (70%); 16 perks taken (3 of 3) | 164 by 265:08 (72%); 16 perks taken · 160 by 266:07 (70%); 16 perks taken · 157 by 261:48 (69%); 16 perks taken (3 of 3) | met |

What is gated, where the brief leaves it open:

- Payback (D93, D107, D108): every level whose worth is income (rate and value levels, and the unlocks of tools and crew) bought with a payback in view, as the catalog card shows one (D198). Levels bought on the random fifth with no payback in view, which the card does not estimate either, are counted and shown (D136).
- A new tool about 1.5 times ahead (D212): on the tools' rates, the power budget's own unit: the new tool's work rate as it opens against the tool in use with the levels owned then (the fan, a second source, with the Glazier against the Glazier alone), at least 1.35; and in play never behind: what the new tool takes a second at work in its first five minutes against the old tool in the five before, at least 1.

Why the rows marked *(reported)* are shown and fail nothing (none is a band that was missed and let through):

- The longest gap between purchases. The brief asks its four minutes of "a policy that buys the best affordable item", so the best-payback policy is held to it, further down (D186). The reference also saves for an unlock or a certificate and buys at random one time in five; its own longest gap is shown.
- The payback medians' rise on one seed. It is gated on the five seeds pooled at each draw (D216, D237, below): one seed's half hour holds 9 to 17 levels, and its median moves by about a fifth by chance.
- Levels whose worth is the player's own time (the pouch, the pour, walking, the hookup). Their card shows the seconds a minute they save and no payback, so there is no payback to judge (D107, D198). How many were bought, how they were chosen and what they saved is shown.
- The player's own removal a second of the shift round a new tool (D36's reading). Those minutes also hold the shopping, the map, the pause to read and the first trips, and on the same donut another throw of the reference's coin moves it by a fifth either way (D212). The two rows above it are gated.
- The removal rate's rise on one seed. It is gated on the five seeds pooled at each draw (D228, D237, below): on one run about one ten-minute window in nine falls by chance (D227).

## Payback by half hour, every seed and the seeds pooled

The brief's "a median that rises smoothly from a minute or two at the start to no more than about 40 minutes in the last hour", read on the reference's levels whose payback is judged (D198), by half hour of the shift clock. The matrix gates it on the 5 seeds pooled (D216): in each half hour that every seed's run covers in full (D108), the median of all their levels together, none more than a fifth below the highest pooled median before it and none over 44:00 (D207). It is pooled at each of the draws 0, 1, 2 and met when two or three of the draws' pools meet it (D237). Each seed's own medians are shown and not gated: one seed's half hour holds 9 to 17 levels, and its median moves by about a fifth by chance. A cell is the median payback and, in brackets, the levels it holds; bold is more than a fifth (20%) below the highest before it in its column, or over the ceiling. Pooled, draw by draw: draw 0 met, draw 1 met, draw 2 met: **met**.

Draw 0:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 7:27 (25) | 6:57 (25) | 6:43 (23) | 7:16 (24) | 7:19 (25) | 7:02 (122) |
| 0:30-1:00 | 13:41 (21) | 14:01 (21) | 12:28 (21) | 14:01 (22) | 13:29 (21) | 13:35 (106) |
| 1:00-1:30 | 18:54 (10) | 19:23 (10) | 17:46 (12) | 21:21 (11) | 20:04 (11) | 19:31 (54) |
| 1:30-2:00 | 19:45 (15) | 18:47 (16) | 15:53 (13) | 21:05 (14) | 19:22 (14) | 19:22 (72) |
| 2:00-2:30 | 35:16 (8) | 34:22 (8) | 30:45 (9) | 39:30 (7) | 34:37 (7) | 35:34 (39) |
| 2:30-3:00 | **27:21 (14)** | 42:41 (14) | 34:42 (14) | 37:57 (16) | 38:36 (15) | 38:11 (73) |
| 3:00-3:30 | 28:31 (9) | **51:48 (9)** | **26:09 (10)** | 43:53 (8) | 39:36 (8) | 34:35 (44) |
| 3:30-4:00 | 41:31 (15) | **39:16 (17)** | 40:26 (16) | 40:59 (17) | 39:20 (15) | 39:41 (80) |

Draw 1:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 7:34 (24) | 8:12 (25) | 7:11 (25) | 6:57 (24) | 6:38 (24) | 7:12 (122) |
| 0:30-1:00 | 12:09 (22) | 12:39 (21) | 15:12 (21) | 13:21 (22) | 11:22 (22) | 12:59 (108) |
| 1:00-1:30 | 23:36 (10) | 20:25 (10) | 22:30 (10) | 20:46 (11) | 20:32 (10) | 22:04 (51) |
| 1:30-2:00 | **16:43 (15)** | 18:49 (15) | 18:36 (16) | 21:52 (16) | 20:04 (14) | 18:53 (76) |
| 2:00-2:30 | 32:52 (9) | 35:00 (9) | 33:33 (6) | 22:38 (10) | 31:38 (9) | 31:38 (43) |
| 2:30-3:00 | 36:55 (13) | 39:56 (14) | 37:36 (16) | **44:50 (11)** | 32:25 (12) | 38:34 (66) |
| 3:00-3:30 | **27:55 (9)** | 42:12 (10) | **44:28 (8)** | **45:29 (13)** | 42:03 (8) | 42:03 (48) |
| 3:30-4:00 | 39:30 (17) | 37:24 (16) | **45:06 (15)** | **34:38 (15)** | 43:56 (14) | 38:24 (77) |

Draw 2:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 6:44 (23) | 7:30 (25) | 7:03 (24) | 8:01 (25) | 6:43 (26) | 7:12 (123) |
| 0:30-1:00 | 13:06 (23) | 14:55 (21) | 13:34 (22) | 13:29 (21) | 13:08 (20) | 13:29 (107) |
| 1:00-1:30 | 20:02 (10) | 23:12 (11) | 21:30 (11) | 21:16 (10) | 21:17 (11) | 22:04 (53) |
| 1:30-2:00 | 19:43 (15) | 19:35 (15) | 22:18 (15) | 19:03 (16) | 19:14 (14) | 20:04 (75) |
| 2:00-2:30 | 33:13 (8) | 33:00 (8) | 34:42 (8) | 34:15 (9) | 29:01 (9) | 33:28 (42) |
| 2:30-3:00 | 37:17 (14) | 40:19 (14) | 29:57 (14) | 43:27 (12) | 36:56 (14) | 36:46 (68) |
| 3:00-3:30 | 30:34 (8) | **45:43 (9)** | 40:10 (8) | **33:51 (9)** | 36:07 (8) | 34:31 (42) |
| 3:30-4:00 | 42:36 (15) | 39:46 (15) | 40:42 (17) | 39:50 (17) | 43:44 (15) | 40:42 (79) |

## Removal rate by ten-minute window, every seed and the seeds pooled

The brief's "averaged over ten-minute windows, the removal rate keeps rising until Last Call begins", read on the reference's runs, in sprinkles removed a second. The matrix gates it on the 5 seeds pooled (D228): in each ten-minute window of the shift clock that ends before Last Call in every seed's run (before the earliest of their Last Calls), the runs' removal together, shown as a run's average; no window below the one before it. It is pooled at each of the draws 0, 1, 2 and met when two or three of the draws' pools meet it (D237). Each seed's own windows, to its own Last Call, are shown and not gated: one run's rate grows about a sixth a window with a spread of about as much, so about one window in nine falls by chance (D227). Bold is below the window before it in its column. Pooled, draw by draw: draw 0 met, draw 1 met, draw 2 met: **met**.

Draw 0:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 22 | 22 | 24 | 22 | 22 |
| 0:20-0:30 | 52 | 53 | 49 | 51 | 48 | 51 |
| 0:30-0:40 | 72 | 70 | 68 | 69 | 65 | 69 |
| 0:40-0:50 | 129 | 140 | 109 | 128 | 120 | 125 |
| 0:50-1:00 | 217 | 211 | 193 | 229 | 199 | 210 |
| 1:00-1:10 | 278 | 327 | 259 | 323 | 300 | 297 |
| 1:10-1:20 | 380 | 493 | 432 | 472 | 373 | 430 |
| 1:20-1:30 | 543 | 559 | 525 | 544 | 516 | 537 |
| 1:30-1:40 | 579 | 576 | **499** | 624 | 550 | 566 |
| 1:40-1:50 | 706 | 853 | 663 | 928 | 635 | 757 |
| 1:50-2:00 | 1024 | 1151 | 806 | 1078 | 924 | 997 |
| 2:00-2:10 | 1220 | 1370 | 1073 | 1251 | 1081 | 1199 |
| 2:10-2:20 | 1441 | 1415 | 1381 | **1249** | 1318 | 1361 |
| 2:20-2:30 | 1691 | 1690 | 1743 | 1560 | 1735 | 1684 |
| 2:30-2:40 | 1753 | 2080 | **1593** | 1750 | 1741 | 1783 |
| 2:40-2:50 | 1973 | 2205 | 2176 | 2292 | 2282 | 2186 |
| 2:50-3:00 | 2750 | 2706 | 2528 | 2714 | 2322 | 2604 |
| 3:00-3:10 | 2918 | 3113 | 2600 | 2968 | 2859 | 2892 |
| 3:10-3:20 | 3517 | 3819 | 3531 | 3854 | 3619 | 3668 |
| 3:20-3:30 | 3828 | 3860 | 4043 | **3701** | 3676 | 3821 |
| 3:30-3:40 | 4321 | 4770 | **3573** | 4751 | **3217** | 4126 |
| 3:40-3:50 | 4597 | 4993 | 4803 | 4997 | 5233 | 4924 |
| 3:50-4:00 | 5480 | 5370 | 5474 | 5637 | **4446** | 5282 |
| 4:00-4:10 | 6018 | 7293 | 6496 | 6822 | 6058 | 6537 |
| 4:10-4:20 | 6491 | - | 7021 | - | 7195 | - |

Draw 1:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 23 | 20 | 25 | 22 | 22 |
| 0:20-0:30 | 52 | 52 | 47 | 49 | 47 | 49 |
| 0:30-0:40 | 67 | 76 | 70 | 72 | 66 | 70 |
| 0:40-0:50 | 140 | 129 | 125 | 136 | 117 | 130 |
| 0:50-1:00 | 218 | 205 | 197 | 231 | 202 | 211 |
| 1:00-1:10 | 272 | 285 | 293 | 307 | 286 | 289 |
| 1:10-1:20 | 383 | 429 | 444 | 500 | 378 | 427 |
| 1:20-1:30 | 565 | 567 | 541 | 602 | 539 | 563 |
| 1:30-1:40 | 580 | 594 | 584 | 670 | 546 | 595 |
| 1:40-1:50 | 747 | 745 | 697 | 975 | 688 | 770 |
| 1:50-2:00 | 889 | 1099 | 1025 | 1185 | 924 | 1024 |
| 2:00-2:10 | 1172 | 1251 | 1262 | 1410 | 1116 | 1242 |
| 2:10-2:20 | 1328 | 1502 | 1472 | 1590 | 1330 | 1445 |
| 2:20-2:30 | 1724 | 1618 | 1610 | 1699 | 1472 | 1625 |
| 2:30-2:40 | **1689** | 1806 | 1874 | 2099 | 1687 | 1831 |
| 2:40-2:50 | 2318 | 2430 | 2312 | 2590 | 2062 | 2342 |
| 2:50-3:00 | 2429 | 2882 | 2690 | 2903 | 2376 | 2656 |
| 3:00-3:10 | 3042 | 3296 | **2675** | 3112 | 3019 | 3029 |
| 3:10-3:20 | 3171 | 3723 | 3469 | 3726 | 3300 | 3478 |
| 3:20-3:30 | 4256 | **3672** | 3901 | 3834 | 3476 | 3828 |
| 3:30-3:40 | **4002** | 4920 | 4106 | 5223 | **3244** | 4299 |
| 3:40-3:50 | 4889 | 5311 | 4962 | 5403 | 4715 | 5056 |
| 3:50-4:00 | 5832 | **5259** | 5397 | 5788 | 5137 | 5483 |
| 4:00-4:10 | 6088 | 7391 | 5929 | 6777 | 5387 | 6314 |
| 4:10-4:20 | **5844** | - | - | - | 7421 | - |

Draw 2:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 22 | 22 | 20 | 22 | 21 |
| 0:20-0:30 | 50 | 52 | 47 | 54 | 48 | 50 |
| 0:30-0:40 | 69 | 73 | 68 | 69 | 70 | 70 |
| 0:40-0:50 | 131 | 118 | 127 | 133 | 125 | 127 |
| 0:50-1:00 | 192 | 207 | 218 | 220 | 189 | 205 |
| 1:00-1:10 | 269 | 348 | 287 | 308 | 310 | 304 |
| 1:10-1:20 | 433 | 491 | 361 | 446 | 489 | 444 |
| 1:20-1:30 | 500 | 524 | 548 | 519 | 569 | 532 |
| 1:30-1:40 | 570 | 635 | 567 | 568 | 603 | 589 |
| 1:40-1:50 | 649 | 788 | 703 | 805 | 706 | 730 |
| 1:50-2:00 | 870 | 1089 | 965 | 1141 | 982 | 1009 |
| 2:00-2:10 | 1254 | 1400 | 1309 | 1203 | 1310 | 1295 |
| 2:10-2:20 | 1374 | 1643 | 1425 | 1505 | 1481 | 1486 |
| 2:20-2:30 | 1628 | **1515** | 1735 | 1719 | 1678 | 1655 |
| 2:30-2:40 | 1665 | 2071 | 1767 | 1763 | **1616** | 1776 |
| 2:40-2:50 | 2068 | 2368 | 2158 | 2180 | 2457 | 2246 |
| 2:50-3:00 | 2334 | 2483 | 2722 | 2710 | 2849 | 2619 |
| 3:00-3:10 | 3010 | 3254 | 2757 | 2827 | 2945 | 2959 |
| 3:10-3:20 | 3408 | 3482 | 3601 | 3475 | 3470 | 3487 |
| 3:20-3:30 | 4023 | 3513 | 3896 | 3664 | **3383** | 3696 |
| 3:30-3:40 | **3616** | 4532 | **3776** | 4182 | **3342** | 3890 |
| 3:40-3:50 | 5145 | 4891 | 5018 | 5105 | 5094 | 5051 |
| 3:50-4:00 | 5505 | 5382 | 5907 | 5845 | 5684 | 5664 |
| 4:00-4:10 | **5134** | 6353 | 6420 | 7110 | 5718 | 6147 |
| 4:10-4:20 | 7633 | - | - | - | 6875 | - |

## All three model players

| Model | Seed | Draw | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 0 | 3:03 | 2:33 | 19:16 | 21:31 | 39:15 | 21 / 50 | 0.149% | 0.947% | 28.3% | 4:20:26 | 4:21:54 | 55.8% |
| steady | house | 1 | 3:17 | 2:41 | 19:19 | 21:38 | 38:26 | 21 / 50 | 0.148% | 0.959% | 27.9% | 4:20:31 | 4:21:41 | 59.1% |
| steady | house | 2 | 2:58 | 2:30 | 18:58 | 21:50 | 38:34 | 20 / 49 | 0.145% | 0.893% | 26.9% | 4:21:21 | 4:22:57 | 59.8% |
| steady | 11 | 0 | 3:03 | 2:33 | 18:54 | 20:59 | 37:57 | 21 / 51 | 0.152% | 0.958% | 30.4% | 4:16:10 | 4:17:07 | 58.0% |
| steady | 11 | 1 | 2:58 | 2:30 | 18:45 | 20:23 | 35:32 | 21 / 50 | 0.154% | 0.937% | 30.0% | 4:16:57 | 4:18:09 | 58.4% |
| steady | 11 | 2 | 3:03 | 2:33 | 18:59 | 20:50 | 38:44 | 20 / 50 | 0.150% | 0.909% | 30.2% | 4:18:16 | 4:20:01 | 55.6% |
| steady | 22 | 0 | 3:03 | 2:33 | 18:55 | 21:26 | 38:07 | 20 / 49 | 0.144% | 0.848% | 27.0% | 4:21:35 | 4:23:08 | 58.2% |
| steady | 22 | 1 | 2:56 | 2:35 | 18:40 | 21:45 | 39:24 | 20 / 50 | 0.137% | 0.885% | 29.2% | 4:19:52 | 4:21:16 | 59.1% |
| steady | 22 | 2 | 3:03 | 2:33 | 19:17 | 21:25 | 40:06 | 20 / 50 | 0.142% | 0.931% | 28.7% | 4:19:09 | 4:20:29 | 60.6% |
| steady | 33 | 0 | 3:17 | 2:42 | 19:13 | 20:23 | 37:31 | 20 / 50 | 0.153% | 0.966% | 29.2% | 4:17:35 | 4:19:32 | 60.5% |
| steady | 33 | 1 | 3:03 | 2:34 | 18:25 | 20:26 | 37:24 | 21 / 50 | 0.151% | 0.989% | 32.6% | 4:13:49 | 4:14:58 | 60.1% |
| steady | 33 | 2 | 2:55 | 2:35 | 19:32 | 20:48 | 38:01 | 20 / 50 | 0.149% | 0.956% | 29.4% | 4:18:09 | 4:19:24 | 60.1% |
| steady | 44 | 0 | 3:03 | 2:33 | 18:59 | 20:58 | 38:08 | 20 / 50 | 0.143% | 0.876% | 27.2% | 4:23:41 | 4:25:08 | 58.7% |
| steady | 44 | 1 | 3:03 | 2:33 | 18:37 | 20:19 | 39:51 | 20 / 50 | 0.142% | 0.877% | 26.5% | 4:24:52 | 4:26:07 | 60.6% |
| steady | 44 | 2 | 3:03 | 2:33 | 18:43 | 20:28 | 38:14 | 20 / 51 | 0.143% | 0.875% | 29.6% | 4:20:20 | 4:21:48 | 57.4% |
| expert | house | one run | 1:58 | 1:41 | 10:58 | 14:52 | 33:23 | 27 / 58 | 0.301% | 2.325% | 62.1% | 3:26:39 | 3:27:53 | 59.6% |
| expert | 11 | one run | 1:58 | 1:41 | 10:48 | 15:26 | 33:23 | 26 / 56 | 0.282% | 2.184% | 60.4% | 3:28:15 | 3:29:31 | 58.4% |
| expert | 22 | one run | 1:58 | 1:42 | 11:00 | 15:34 | 32:59 | 27 / 57 | 0.296% | 2.375% | 64.4% | 3:24:22 | 3:25:29 | 59.4% |
| expert | 33 | one run | 1:58 | 1:42 | 11:06 | 15:27 | 27:25 | 27 / 62 | 0.307% | 2.615% | 70.9% | 3:20:47 | 3:22:03 | 64.4% |
| expert | 44 | one run | 1:58 | 1:42 | 10:58 | 15:45 | 34:06 | 26 / 57 | 0.273% | 2.290% | 64.9% | 3:23:33 | 3:24:48 | 60.9% |
| casual | house | one run | 11:43 | 4:39 | 40:12 | 42:53 | 57:28 | 12 / 34 | 0.032% | 0.248% | 7.1% | 6:09:24 | 6:11:25 | 41.8% |
| casual | 11 | one run | 11:40 | 4:39 | 38:52 | 41:35 | 56:49 | 12 / 34 | 0.032% | 0.260% | 7.5% | 6:08:37 | 6:11:49 | 42.3% |
| casual | 22 | one run | 11:41 | 4:39 | 39:57 | 42:58 | 57:32 | 12 / 34 | 0.032% | 0.246% | 6.9% | 6:14:13 | 6:17:08 | 38.6% |
| casual | 33 | one run | 11:43 | 4:40 | 39:25 | 42:00 | 56:50 | 12 / 36 | 0.037% | 0.262% | 7.3% | 6:06:07 | 6:09:04 | 37.9% |
| casual | 44 | one run | 11:43 | 4:39 | 40:33 | 43:14 | 57:40 | 12 / 34 | 0.031% | 0.242% | 7.1% | 6:10:33 | 6:12:58 | 40.1% |

## Policy matrix

Every player against the reference player on the same seed and draw (a player that flips no coin has one run, set against each of the reference's three): the median of the seeds' runs, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time. The band is judged seed by seed, two of three (D237: the next table).

| Player | Finish | Against the reference's finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Band | Result |
|---|---|---|---|---|---|---|---|---|
| Fast expert | 3:25:29 (3:22:03 to 3:29:31) | 0.79x (0.77x to 0.81x) | 17.88% (16.44% to 18.50%) | 2.26x (1.93x to 2.58x) | 0.75x (0.73x to 0.78x) | 0.73x (0.71x to 0.77x) | finishes in no less than 3:15 and no less than 75% of the reference time | met |
| Casual | 6:11:49 (6:09:04 to 6:17:08) | 1.42x (1.40x to 1.45x) | 2.11% (2.09% to 2.24%) | 0.27x (0.24x to 0.30x) | 1.54x (1.50x to 1.56x) | 1.53x (1.50x to 1.60x) | finishes within 6:30 | met |
| Best payback | 4:24:53 (4:23:28 to 4:28:12) | 1.01x (1.01x to 1.05x) | 7.16% (7.07% to 7.63%) | 0.93x (0.79x to 1.06x) | 1.01x (0.99x to 1.02x) | 1.02x (0.98x to 1.07x) | finishes within twice the reference time | met |
| Cheapest first | 4:34:43 (4:32:46 to 4:38:07) | 1.05x (1.03x to 1.07x) | 5.54% (5.33% to 5.93%) | 0.70x (0.65x to 0.77x) | 1.06x (1.05x to 1.09x) | 1.12x (1.08x to 1.15x) | finishes within twice the reference time | met |
| Random purchases | 4:40:07 (4:31:26 to 4:43:25) | 1.06x (1.04x to 1.09x) | 5.45% (5.15% to 5.84%) | 0.69x (0.60x to 0.79x) | 1.08x (1.03x to 1.15x) | 1.12x (1.09x to 1.17x) | finishes within twice the reference time | met |
| Saver (hoards for the next tool) | 4:24:23 (4:18:46 to 4:33:44) | 1.01x (0.98x to 1.06x) | 7.17% (5.47% to 7.79%) | 0.91x (0.64x to 1.07x) | 1.03x (0.97x to 1.08x) | 1.03x (0.98x to 1.13x) | finishes within twice the reference time | met |
| Far-zone rusher | 4:23:49 (4:18:37 to 4:31:49) | 1.01x (0.99x to 1.04x) | 7.67% (7.42% to 8.45%) | 1.02x (0.91x to 1.09x) | 0.96x (0.94x to 1.00x) | 0.99x (0.97x to 1.04x) | finishes within twice the reference time | met |
| No crew | 7:36:10 (6:40:56 to 8:40:30) | 1.74x (1.57x to 1.98x) | 4.84% (4.50% to 5.81%) | 0.63x (0.54x to 0.77x) | 1.09x (1.04x to 1.14x) | 1.17x (1.10x to 1.21x) | finishes within twice the reference time | met |
| Crew manager (no hand tools after 1:00) | -; 15 cut off at 10:00:00 | - | 2.59% (2.22% to 2.68%) | 0.33x (0.26x to 0.38x) | 1.02x (0.99x to 1.22x) | 1.72x (1.59x to 1.89x) | takes at least twice as long as the reference | met |
| Completionist (every ticket and find) | 4:19:56 (4:14:45 to 4:23:04) | 0.99x (0.97x to 1.02x) | 8.42% (7.54% to 8.80%) | 1.03x (0.92x to 1.18x) | 0.99x (0.96x to 1.02x) | 0.99x (0.94x to 1.03x) | finishes within twice the reference time | met |

Each finishing band seed by seed: the player's finish against the reference's of the same draw, draws 0, 1 and 2 in order (the expert's bell and its ratio, the casual player's bell, the others' ratio); a run that missed is in bold, and the band is met on a seed when two or three of its runs meet it (D237).

| Player | Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | finishes in no less than 3:15 and no less than 75% of the reference time | 3:27:53, 0.79x · 3:27:53, 0.79x · 3:27:53, 0.79x (3 of 3) | 3:29:31, 0.81x · 3:29:31, 0.81x · 3:29:31, 0.81x (3 of 3) | 3:25:29, 0.78x · 3:25:29, 0.79x · 3:25:29, 0.79x (3 of 3) | 3:22:03, 0.78x · 3:22:03, 0.79x · 3:22:03, 0.78x (3 of 3) | 3:24:48, 0.77x · 3:24:48, 0.77x · 3:24:48, 0.78x (3 of 3) | met |
| Casual | finishes within 6:30 | 6:11:25 · 6:11:25 · 6:11:25 (3 of 3) | 6:11:49 · 6:11:49 · 6:11:49 (3 of 3) | 6:17:08 · 6:17:08 · 6:17:08 (3 of 3) | 6:09:04 · 6:09:04 · 6:09:04 (3 of 3) | 6:12:58 · 6:12:58 · 6:12:58 (3 of 3) | met |
| Best payback | finishes within twice the reference time | 1.01x · 1.01x · 1.01x (3 of 3) | 1.02x · 1.02x · 1.01x (3 of 3) | 1.01x · 1.01x · 1.02x (3 of 3) | 1.03x · 1.05x · 1.03x (3 of 3) | 1.01x · 1.01x · 1.02x (3 of 3) | met |
| Cheapest first | finishes within twice the reference time | 1.05x · 1.05x · 1.05x (3 of 3) | 1.07x · 1.06x · 1.06x (3 of 3) | 1.06x · 1.06x · 1.07x (3 of 3) | 1.05x · 1.07x · 1.05x (3 of 3) | 1.03x · 1.03x · 1.04x (3 of 3) | met |
| Random purchases | finishes within twice the reference time | 1.07x · 1.05x · 1.04x (3 of 3) | 1.09x · 1.09x · 1.07x (3 of 3) | 1.06x · 1.06x · 1.09x (3 of 3) | 1.06x · 1.08x · 1.08x (3 of 3) | 1.06x · 1.06x · 1.04x (3 of 3) | met |
| Saver (hoards for the next tool) | finishes within twice the reference time | 1.01x · 1.00x · 0.98x (3 of 3) | 1.06x · 1.01x · 1.03x (3 of 3) | 1.00x · 1.01x · 1.01x (3 of 3) | 1.01x · 1.05x · 1.02x (3 of 3) | 1.00x · 1.00x · 1.01x (3 of 3) | met |
| Far-zone rusher | finishes within twice the reference time | 1.01x · 1.01x · 0.99x (3 of 3) | 1.02x · 1.01x · 0.99x (3 of 3) | 1.03x · 1.04x · 1.00x (3 of 3) | 1.04x · 1.03x · 1.00x (3 of 3) | 1.02x · 0.99x · 1.04x (3 of 3) | met |
| No crew | finishes within twice the reference time | 1.69x · 1.67x · 1.98x (3 of 3) | 1.73x · 1.82x · 1.78x (3 of 3) | 1.60x · 1.72x · 1.80x (3 of 3) | 1.79x · 1.57x · 1.61x (3 of 3) | 1.75x · 1.79x · 1.74x (3 of 3) | met |
| Crew manager (no hand tools after 1:00) | takes at least twice as long as the reference | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | met |
| Completionist (every ticket and find) | finishes within twice the reference time | 0.99x · 0.99x · 0.98x (3 of 3) | 0.99x · 1.02x · 0.99x (3 of 3) | 1.00x · 1.01x · 1.00x (3 of 3) | 1.00x · 1.02x · 1.00x (3 of 3) | 0.97x · 0.98x · 0.99x (3 of 3) | met |

Every catalog level is bought by the best-payback policy before 95% of the donut: **met on every seed**.

No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): **met on every seed** (house 3:52, 11 3:53, 22 3:28, 33 3:49, 44 3:48).

## Milestone spacing, every player

Until the countdown: the longest gap between milestones (the brief: at most 15 minutes) and, after the slash, the shortest where a threshold was chosen for the curve (at least 5; the brief's own 1-2-5 rungs and tenths may come faster). Gated for the reference (its table above, two of three: D237), shown for the other players; a player that flips a coin shows its draws 0, 1 and 2 in order; bold is out of the band (D199).

| Player | house | 11 | 22 | 33 | 44 |
|---|---|---|---|---|---|
| Steady active (the reference) (gated) | 11:54 / 6:13 · 12:28 / 5:52 · 12:03 / 6:25 | 11:45 / 6:30 · 12:04 / 6:44 · 11:52 / 6:21 | 13:26 / 6:04 · 12:03 / 6:25 · 11:59 / 6:19 | 12:42 / 6:21 · 12:15 / 6:36 · 12:01 / 6:30 | 12:14 / 6:01 · 12:05 / 6:36 · 12:38 / 6:38 |
| Fast expert | 11:48 / **4:36** | 12:09 / **4:32** | 11:17 / **4:56** | 12:07 / **4:17** | 11:04 / **4:04** |
| Casual | **18:55** / 8:36 | **18:16** / 7:56 | **18:41** / 8:39 | **17:40** / 8:55 | **18:28** / 8:10 |
| Best payback | 12:55 / 6:38 | 11:53 / 6:15 | 13:41 / 6:05 | **17:49** / 6:10 | 13:49 / 5:57 |
| Cheapest first | 14:18 / 5:33 | 14:52 / 6:15 | 14:16 / 6:21 | 13:20 / 6:32 | 14:27 / 5:53 |
| Random purchases | 14:36 / 6:01 · 13:05 / 6:10 · 14:24 / 6:03 | 14:47 / 6:34 · 13:36 / 6:08 · 13:36 / 6:26 | 13:55 / 6:57 · 13:18 / 6:29 · 13:40 / 6:24 | 14:24 / 6:31 · 13:20 / 5:41 · 13:39 / 6:31 | 13:36 / 6:07 · 14:07 / 6:19 · 14:25 / 5:44 |
| Saver (hoards for the next tool) | 12:00 / 6:16 · 12:21 / 5:51 · 11:47 / 6:51 | **19:54** / 6:16 · 12:28 / 6:42 · 12:09 / 6:45 | 13:55 / 6:22 · 11:53 / 6:26 · 11:53 / 6:49 | 11:57 / 6:18 · 11:52 / 6:54 · 12:18 / 6:07 | 12:45 / 6:53 · 12:15 / 6:36 · 12:03 / 6:19 |
| Far-zone rusher | 12:39 / 5:27 · 12:26 / 5:22 · 11:55 / 5:42 | 12:33 / 6:10 · 11:35 / 6:05 · 12:05 / 5:34 | 11:47 / 6:41 · 13:06 / 5:41 · 11:58 / 5:20 | 12:17 / 6:08 · 12:31 / 5:07 · 11:39 / 5:11 | 11:38 / 6:34 · 12:28 / 5:56 · 12:09 / 6:13 |
| No crew | **32:11** / 7:59 · **46:00** / 7:48 · **62:41** / 7:55 | **39:41** / 7:52 · **37:33** / 8:33 · **49:55** / 7:46 | **34:50** / 7:39 · **35:23** / 7:59 · **46:33** / 8:20 | **44:21** / 8:05 · **37:59** / 7:22 · **28:36** / 8:04 | **43:21** / 6:39 · **42:37** / 6:24 · **48:51** / 6:57 |
| Crew manager (no hand tools after 1:00) | **68:03** / 7:08 · **65:52** / 10:36 · **66:30** / 9:59 | **63:00** / 10:56 · **63:12** / 9:39 · **61:47** / 8:11 | **59:48** / 8:34 · **68:11** / 9:45 · **65:24** / 8:48 | **66:15** / 14:24 · **64:25** / 8:42 · **61:49** / 7:08 | **61:26** / 11:21 · **58:12** / 11:05 · **68:52** / 12:05 |
| Completionist (every ticket and find) | 12:50 / 6:23 · 12:18 / 6:19 · 12:36 / 6:48 | 12:15 / 6:20 · 12:46 / 6:34 · 11:08 / 6:22 | 12:19 / 6:16 · 13:09 / 6:00 · 11:58 / 6:23 | 12:27 / 6:21 · 12:56 / 6:31 · 13:38 / 6:20 | 12:29 / 6:00 · 11:42 / 6:18 · 12:39 / 6:17 |

## Perks

Every built perk is taken by at least one player of the matrix: a perk nobody takes is filler. Read on the matrix at each draw, met when two or three of the draws meet it (D237): draw 0 met, draw 1 met, draw 2 met. **Met.**

| Perk | Stars | Taken by (any draw) | Taken at draws |
|---|---|---|---|
| colourChain | 15 | Steady active (the reference), Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| earlySweep | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| candyJump | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| nightShift | 12 | Casual, Cheapest first, Random purchases, Completionist (every ticket and find) | 0, 1, 2 |
| sweepSpread | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| wideChute | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| glazeSkate | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| crewReports | 9 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| forkCandy | 8 | Fast expert, Casual, Best payback, Cheapest first, Random purchases, Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| stragglerGlow | 7 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| thirdHand | 14 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| ticketRadar | 5 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| swapAnytime | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| chainSweep | 13 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| handChains | 9 | Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| glintRange | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| rideOnPour | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| fanBounce | 12 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| swarmSplit | 12 | Casual, Cheapest first, Random purchases, Completionist (every ticket and find) | 0, 1, 2 |
| botFollow | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| colonyMove | 7 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| postCandy | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| luckyMug | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| earlyLastCall | 11 | Casual, Cheapest first, Random purchases, No crew | 0, 1, 2 |

## Second Helping

A Second Helping starts from the reference's house shift (draw 0), with the 16 perks it held at the bell and the 20 things it had seen and read (no first sight on a second shift: D200), on each other seed of the matrix. Each shift is played 4 times on the same donut, with other throws of the reference's coin (draws 0 to 2 of the first shift are the matrix's own runs): one draw against one is a lottery, since the reference's bell spreads by minutes from draw to draw. The reference's Second Helping is clearly faster when every one of its draws rings the bell before every draw of its first shift there (by chance once in 70; the brief: "a faster and different run"); the change of the means is shown beside it. The no-crew policy's No Crew Second Helping must ring within twice the reference's first shift there (the brief's band for a player who buys no crew): its draws 0, 1, 2, each against the first shift of the same draw (the ratio shown; a run that missed in bold), met when two or three of them meet it (D237). **Met on every seed.**

| Seed | First shift (reference, 4 draws) | Second Helping (reference, 4 draws) | Mean, first shift | Mean, Second Helping | Change of the means | Fastest first shift less slowest Second Helping | No Crew (no-crew policy) against the first shift, within twice |
|---|---|---|---|---|---|---|---|
| 11 | 257:07, 258:09, 260:01, 260:28 | 238:46, 241:07, 240:40, 242:36 | 258:56 | 240:47 | -7.0% | 14:31 | 1.67x · 1.70x · 1.64x (3 of 3) |
| 22 | 263:08, 261:16, 260:29, 262:47 | 241:03, 245:02, 244:03, 239:39 | 261:55 | 242:26 | -7.4% | 15:28 | 1.60x · 1.86x · 1.60x (3 of 3) |
| 33 | 259:32, 254:58, 259:24, 259:09 | 244:27, 244:17, 241:39, 245:43 | 258:16 | 244:01 | -5.5% | 9:15 | 1.68x · 1.72x · 1.54x (3 of 3) |
| 44 | 265:08, 266:07, 261:48, 263:47 | 246:31, 242:37, 242:35, 243:39 | 264:12 | 243:51 | -7.7% | 15:16 | 1.56x · 1.59x · 1.46x (3 of 3) |

## Plaques

Every plaque is earned by at least one run of the matrix by the bell, except the 2 that ask for one deliberate act no model player is written to do, which this band leaves out (D178): theHair, which 45 of the 125 runs come by all the same; refund, which no run earns. Read on the matrix at each draw, met when two or three of the draws meet it (D237): draw 0 met, draw 1 met, draw 2 met. **Met.** The reference earns 31 · 30 · 30 of 33 on the house seed (draws 0, 1, 2).

| Plaque | Runs that earn it | Players | Earliest | Earned at draws | Reference, house seed (draw 0) |
|---|---|---|---|---|---|
| firstPluck | 125 of 125 | 11 of 11 | 0:01 | 0, 1, 2 | 0:01 |
| firstPour | 125 of 125 | 11 of 11 | 0:09 | 0, 1, 2 | 0:11 |
| firstPurchase | 125 of 125 | 11 of 11 | 0:10 | 0, 1, 2 | 0:12 |
| firstTile | 125 of 125 | 11 of 11 | 1:41 | 0, 1, 2 | 2:33 |
| brush | 125 of 125 | 11 of 11 | 1:58 | 0, 1, 2 | 3:03 |
| scraper | 125 of 125 | 11 of 11 | 27:25 | 0, 1, 2 | 39:15 |
| vac | 110 of 125 | 10 of 11 | 49:59 | 0, 1, 2 | 74:41 |
| ride | 110 of 125 | 10 of 11 | 101:42 | 0, 1, 2 | 137:31 |
| fan | 110 of 125 | 10 of 11 | 176:36 | 0, 1, 2 | 231:07 |
| fork | 125 of 125 | 11 of 11 | 39:13 | 0, 1, 2 | 47:16 |
| firstInlet | 125 of 125 | 11 of 11 | 12:06 | 0, 1, 2 | 18:55 |
| ants | 110 of 125 | 10 of 11 | 14:41 | 0, 1, 2 | 21:06 |
| bots | 110 of 125 | 10 of 11 | 53:53 | 0, 1, 2 | 77:05 |
| posts | 110 of 125 | 10 of 11 | 76:49 | 0, 1, 2 | 103:57 |
| flies | 110 of 125 | 10 of 11 | 146:07 | 0, 1, 2 | 187:42 |
| firstZone | 125 of 125 | 11 of 11 | 19:49 | 0, 1, 2 | 27:58 |
| halfZones | 125 of 125 | 11 of 11 | 84:16 | 0, 1, 2 | 117:14 |
| allZones | 110 of 125 | 10 of 11 | 201:59 | 0, 1, 2 | 261:50 |
| firstFind | 125 of 125 | 11 of 11 | 13:01 | 0, 1, 2 | 19:55 |
| allFinds | 54 of 125 | 8 of 11 | 205:21 | 0, 1, 2 | 248:45 |
| theHair | 45 of 125 | 7 of 11 | 178:54 | 0, 1, 2 | - |
| firstOrder | 125 of 125 | 11 of 11 | 3:37 | 0, 1, 2 | 5:32 |
| allOrders | 104 of 125 | 9 of 11 | 245:42 | 0, 1, 2 | 254:29 |
| firstChain | 125 of 125 | 11 of 11 | 24:39 | 0, 1, 2 | 38:52 |
| bigChain | 110 of 125 | 10 of 11 | 65:48 | 0, 1, 2 | 128:57 |
| firstPerk | 125 of 125 | 11 of 11 | 2:41 | 0, 1, 2 | 20:00 |
| refund | 0 of 125 (by choice) | 0 of 11 | - | - | - |
| shoo | 125 of 125 | 11 of 11 | 9:03 | 0, 1, 2 | 14:05 |
| halfway | 110 of 125 | 10 of 11 | 163:22 | 0, 1, 2 | 212:48 |
| catalogOut | 90 of 125 | 8 of 11 | 235:19 | 0, 1, 2 | 247:35 |
| staffParty | 90 of 125 | 8 of 11 | 235:19 | 0, 1, 2 | 247:35 |
| lastCall | 110 of 125 | 10 of 11 | 200:47 | 0, 1, 2 | 260:26 |
| bell | 110 of 125 | 10 of 11 | 202:03 | 0, 1, 2 | 261:53 |

## The bands no run here measures

Every player of the matrix presses something, none leaves the page and none plays the rules' edges on purpose, so four of the brief's bands are held by tests (`npm run check`, and the browser's in `npm run verify`):

- With no input at all the game does not finish itself: certificates have to be bought, crew placed or assigned, and the last sprinkle needs a hand: `tests/rules/economy.test.ts`, "stands still without input: nothing is bought, placed or certified by itself"; `tests/rules/endgame.test.ts`, "goes only by hand, with the tweezers; the brush passes over it".
- Away progress: the crew work on for at most 30 minutes of crew time an absence, that time is added to the shift clock, and a receipt says what they did: `tests/rules/away.test.ts`, "the crew work on for at most 30 minutes of crew time, and the shift clock moves on with them"; `tests/e2e/away.spec.ts`, "a page hidden for ten minutes: the crew worked meanwhile, and the player found the receipt on coming back".
- The player's own tools stop the moment the page is hidden: `tests/e2e/comfort.spec.ts`, "the page hidden stops the player's own tools, whatever is toggled or locked".
- No order of purchases leaves the player stuck: `tests/rules/stuck.test.ts`, "games buying in random orders, some never buying a certificate themselves, play to the last sprinkle".

## Reference player on the house seed (draw 0), minute by minute

| Minute | Share | You /s | Crew /s | Income $/min | Earned | Tool | Pouch | Top zone | Inlets | Colonies |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000% | 0.8 | 0.0 | 0.62 | $0.62 | tweezers | 40 | 1 | 0 | 0 |
| 2 | 0.001% | 1.9 | 0.0 | 1.20 | $1.82 | tweezers | 70 | 1 | 0 | 0 |
| 3 | 0.001% | 2.9 | 0.0 | 2.20 | $4.02 | tweezers | 70 | 1 | 0 | 0 |
| 4 | 0.002% | 3.0 | 0.0 | 1.74 | $5.76 | brush | 110 | 1 | 0 | 0 |
| 5 | 0.002% | 4.1 | 0.0 | 3.54 | $9.30 | brush | 110 | 1 | 0 | 0 |
| 10 | 0.009% | 7.3 | 0.0 | 5.46 | $36.58 | brush | 170 | 1 | 0 | 0 |
| 15 | 0.023% | 13.8 | 0.0 | 12.08 | $96.97 | brush | 500 | 1 | 0 | 0 |
| 20 | 0.049% | 28.0 | 0.0 | 25.81 | $226 | brush | 800 | 2 | 1 | 0 |
| 25 | 0.092% | 31.0 | 7.0 | 58.84 | $520 | brush | 800 | 2 | 1 | 2 |
| 30 | 0.149% | 39.7 | 14.0 | 144.35 | $1,242 | tweezers | 1200 | 2 | 2 | 3 |
| 35 | 0.208% | 39.2 | 22.5 | 165.14 | $2,068 | brush | 1200 | 3 | 2 | 3 |
| 40 | 0.286% | 40.8 | 34.0 | 271.00 | $3,423 | scraper | 1700 | 3 | 3 | 4 |
| 45 | 0.395% | 62.1 | 51.8 | 531.87 | $6,082 | scraper | 3500 | 3 | 3 | 5 |
| 50 | 0.533% | 74.3 | 63.4 | 584.04 | $9,002 | scraper | 3605 | 3 | 3 | 5 |
| 55 | 0.704% | 105.5 | 73.4 | 1192.01 | $14,962 | scraper | 5150 | 3 | 3 | 6 |
| 60 | 0.947% | 180.4 | 68.1 | 1947.01 | $24,697 | scraper | 7210 | 4 | 4 | 6 |
| 65 | 1.189% | 162.5 | 91.1 | 3944.80 | $44,421 | scraper | 7210 | 4 | 4 | 7 |
| 70 | 1.479% | 186.1 | 111.3 | 4185.58 | $65,349 | scraper | 7210 | 4 | 4 | 7 |
| 75 | 1.750% | 165.4 | 111.2 | 4371.50 | $87,207 | scraper | 10300 | 4 | 5 | 7 |
| 80 | 2.205% | 344.0 | 127.3 | 7393.75 | $124,175 | vac | 10300 | 5 | 5 | 7 |
| 85 | 2.674% | 328.9 | 161.8 | 12493.14 | $186,641 | vac | 10300 | 5 | 5 | 8 |
| 90 | 3.243% | 404.1 | 187.4 | 20490.49 | $289,094 | vac | 14420 | 5 | 5 | 8 |
| 95 | 3.750% | 344.7 | 186.7 | 17493.59 | $376,562 | vac | 14420 | 6 | 5 | 8 |
| 100 | 4.348% | 424.4 | 194.1 | 29072.91 | $521,926 | vac | 14420 | 6 | 5 | 8 |
| 105 | 4.989% | 457.7 | 213.9 | 37415.26 | $709,002 | vac | 14420 | 6 | 6 | 8 |
| 110 | 5.697% | 472.9 | 259.9 | 30547.58 | $861,740 | vac | 14420 | 6 | 7 | 8 |
| 115 | 6.537% | 593.7 | 278.1 | 57299.06 | $1,148,236 | vac | 14420 | 6 | 7 | 8 |
| 120 | 7.652% | 773.5 | 395.1 | 130023.83 | $1,798,355 | vac | 14420 | 7 | 7 | 8 |
| 125 | 8.695% | 678.9 | 406.8 | 124661.68 | $2,421,663 | vac | 14420 | 7 | 8 | 8 |
| 130 | 9.982% | 845.2 | 502.8 | 218121.04 | $3,512,268 | vac | 14420 | 7 | 9 | 8 |
| 135 | 11.307% | 892.0 | 491.8 | 208418.94 | $4,554,363 | vac | 14852 | 7 | 9 | 8 |
| 140 | 12.734% | 1050.1 | 444.1 | 203387.71 | $5,571,302 | Glazier | 14852 | 7 | 9 | 8 |
| 145 | 14.281% | 1148.4 | 465.4 | 348862.08 | $7,315,612 | Glazier | 14852 | 7 | 9 | 8 |
| 150 | 15.964% | 1263.8 | 492.3 | 301881.56 | $8,825,020 | Glazier | 14852 | 7 | 9 | 8 |
| 155 | 17.628% | 1275.0 | 467.4 | 360110.31 | $10,625,571 | Glazier | 14852 | 7 | 9 | 8 |
| 160 | 19.311% | 1314.7 | 443.7 | 465730.45 | $12,954,224 | Glazier | 14852 | 8 | 10 | 8 |
| 165 | 21.315% | 1458.0 | 636.0 | 744077.05 | $16,674,609 | Glazier | 14852 | 8 | 11 | 8 |
| 170 | 23.079% | 1161.5 | 685.7 | 1190808.14 | $22,628,649 | Glazier | 14852 | 9 | 11 | 8 |
| 175 | 25.533% | 1695.2 | 868.9 | 1320916.23 | $29,233,231 | Glazier | 14852 | 9 | 11 | 8 |
| 180 | 28.330% | 1806.5 | 1123.2 | 1590277.33 | $37,184,617 | Glazier | 14852 | 9 | 11 | 8 |
| 185 | 31.526% | 2207.8 | 1131.3 | 1836714.62 | $46,368,190 | Glazier | 14852 | 9 | 11 | 8 |
| 190 | 33.904% | 1291.3 | 1190.2 | 3845912.83 | $65,597,754 | Glazier | 14852 | 10 | 13 | 8 |
| 195 | 37.096% | 2043.7 | 1290.4 | 2851329.42 | $79,854,402 | Glazier | 14852 | 10 | 13 | 8 |
| 200 | 40.620% | 2311.5 | 1379.3 | 2228877.44 | $90,998,789 | Glazier | 14852 | 10 | 14 | 8 |
| 205 | 44.425% | 2591.7 | 1388.5 | 3093638.93 | $106,466,983 | Glazier | 14852 | 10 | 14 | 8 |
| 210 | 47.931% | 2265.5 | 1395.5 | 3340476.45 | $123,169,366 | Glazier | 14852 | 10 | 14 | 8 |
| 215 | 51.848% | 2551.0 | 1546.4 | 4957622.85 | $147,957,480 | Glazier | 14852 | 10 | 14 | 8 |
| 220 | 56.182% | 2971.0 | 1560.9 | 14553948.94 | $220,727,225 | Glazier | 14852 | 10 | 14 | 8 |
| 225 | 60.421% | 2752.1 | 1681.5 | 12421841.94 | $282,836,434 | Glazier | 14852 | 10 | 16 | 8 |
| 230 | 64.962% | 2913.8 | 1837.2 | 11656633.65 | $341,119,603 | Glazier | 14852 | 10 | 16 | 8 |
| 235 | 69.962% | 3405.5 | 1825.5 | 14318536.13 | $412,712,283 | Glazier | 14852 | 10 | 16 | 8 |
| 240 | 75.429% | 3815.5 | 1898.3 | 13004357.95 | $477,734,073 | tweezers | 14852 | 10 | 16 | 8 |
| 245 | 80.689% | 3675.4 | 1827.3 | 40734172.24 | $681,404,934 | Glazier | 14852 | 10 | 16 | 8 |
| 250 | 86.924% | 4534.9 | 1986.7 | 79714407.01 | $1,079,976,969 | Glazier | 14852 | 10 | 16 | 8 |
| 255 | 93.773% | 5257.5 | 1898.6 | 90514917.32 | $1,532,551,556 | Glazier | 14852 | 10 | 16 | 8 |
| 260 | 99.320% | 3986.0 | 1815.1 | 31441878.33 | $1,689,760,947 | vac | 14852 | 10 | 16 | 8 |

## Beats on the house seed (reference player, draw 0)

- 2:33 first tile finished
- 3:03 tool: pastry brush
- 5:19 system: order tickets (the first from a table)
- 12:26 system: tube inlets
- 14:04 system: the first small moment
- 19:16 zone 2 certified
- 19:55 system: the first find
- 20:00 system: the first perk
- 21:06 crew: ants
- 30:30 zone 3 certified
- 38:52 system: the first popping-candy chain
- 39:15 tool: bench scraper
- 44:55 system: pager
- 47:16 tool: dowsing fork
- 52:12 system: tube travel
- 57:10 zone 4 certified
- 64:27 system: hookup
- 74:41 tool: crumb vac
- 77:05 crew: busbots
- 79:24 zone 5 certified
- 90:58 zone 6 certified
- 94:41 system: zipline
- 103:57 crew: suction posts
- 117:56 zone 7 certified
- 121:53 system: route planner
- 130:06 milestone: 10% of the donut
- 137:31 tool: the Glazier
- 150:07 system: the fork's needle
- 156:16 zone 8 certified
- 161:57 milestone: 20% of the donut
- 166:08 zone 9 certified
- 179:10 system: the fork's readout
- 182:45 milestone: 30% of the donut
- 187:42 crew: trained flies
- 189:58 zone 10 certified
- 199:24 milestone: 40% of the donut
- 207:28 system: the swarm flag
- 212:48 milestone: 50% of the donut
- 223:57 milestone: 60% of the donut
- 231:07 tool: fan remote
- 235:04 milestone: 70% of the donut
- 244:00 milestone: 80% of the donut
- 247:35 system: the catalog bought out opens the Staff Party Fund
- 252:26 milestone: 90% of the donut
- 257:36 milestone: the countdown begins
- 260:26 system: Last Call
- 261:54 the last sprinkle and the bell

Gaps: median 4:58, longest 13:59. A zone counts when its certificate opens it; a zone finished is a closed loop, counted in the loop bands, not something new (D199).

## Planned beats

Something new for the reference player, with its target time (src/content/beats.ts: 47 beats; planned gaps 5:00 median, 14:00 at most). Times are h:mm:ss. The last column is what the house run above (draw 0) measured; a dash means that run never came to it.

| Target | Beat | Kind | Measured (house) |
|---|---|---|---|
| 0:03:00 | tile.first | system | 0:02:33 |
| 0:04:00 | tool.brush | tool | 0:03:03 |
| 0:06:00 | system.tickets | system | 0:05:19 |
| 0:10:00 | system.perks | system | 0:20:00 |
| 0:14:00 | system.finds | system | 0:19:55 |
| 0:17:00 | system.inlets | system | 0:12:26 |
| 0:19:00 | zone.2 | zone | 0:19:16 |
| 0:21:00 | crew.ants | crew | 0:21:06 |
| 0:25:00 | system.moments | system | 0:14:04 |
| 0:38:00 | zone.3 | zone | 0:30:30 |
| 0:39:00 | system.candy | system | 0:38:52 |
| 0:40:00 | tool.scraper | tool | 0:39:15 |
| 0:45:00 | tool.fork | tool | 0:47:16 |
| 0:50:00 | system.pager | system | 0:44:55 |
| 0:55:00 | system.tubePass | system | 0:52:12 |
| 1:01:00 | zone.4 | zone | 0:57:10 |
| 1:10:00 | system.hookup | system | 1:04:27 |
| 1:15:00 | tool.vac | tool | 1:14:41 |
| 1:20:00 | crew.bots | crew | 1:17:05 |
| 1:26:00 | zone.5 | zone | 1:19:24 |
| 1:34:00 | system.zipline | system | 1:34:41 |
| 1:39:00 | zone.6 | zone | 1:30:58 |
| 1:47:00 | crew.posts | crew | 1:43:57 |
| 1:56:00 | zone.7 | zone | 1:57:56 |
| 2:06:00 | tool.ride | tool | 2:17:31 |
| 2:20:00 | system.planner | system | 2:01:53 |
| 2:20:18 | milestone.10 | milestone | 2:10:06 |
| 2:27:00 | system.needle | system | 2:30:07 |
| 2:32:00 | zone.8 | zone | 2:36:16 |
| 2:46:00 | zone.9 | zone | 2:46:08 |
| 2:50:42 | milestone.20 | milestone | 2:41:57 |
| 2:54:00 | system.readout | system | 2:59:10 |
| 3:00:00 | crew.flies | crew | 3:07:42 |
| 3:09:00 | zone.10 | zone | 3:09:58 |
| 3:11:54 | milestone.30 | milestone | 3:02:45 |
| 3:24:00 | system.flag | system | 3:27:28 |
| 3:29:24 | milestone.40 | milestone | 3:19:24 |
| 3:40:00 | tool.fan | tool | 3:51:07 |
| 3:43:00 | milestone.50 | milestone | 3:32:48 |
| 3:54:12 | milestone.60 | milestone | 3:43:57 |
| 4:04:18 | milestone.70 | milestone | 3:55:04 |
| 4:13:54 | milestone.80 | milestone | 4:04:00 |
| 4:18:18 | system.staffParty | system | 4:07:35 |
| 4:22:24 | milestone.90 | milestone | 4:12:26 |
| 4:27:42 | milestone.countdown | milestone | 4:17:36 |
| 4:29:36 | system.lastCall | system | 4:20:26 |
| 4:30:00 | ending | ending | 4:21:54 |

## Purchases on the house seed (reference player, draw 0)

Why it was bought: *best*, the best payback on offer; *random*, the reference player's one purchase in five of anything affordable; *gate*, a certificate or a tool unlock it saved up for; *stuck*, the next certificate when no certified zone had work left.

| Time | Item | Kind | Level | Price | Payback (or time saved) at purchase | Why |
|---|---|---|---|---|---|---|
| 0:12 | tweezers.speed | rate | 1 | $0.15 | 1:18 | best |
| 0:46 | tweezers.speed | rate | 2 | $0.17 | 1:37 | best |
| 0:46 | carry.apron | friction | 1 | $0.30 | saves 3.9 s a minute | best |
| 1:15 | tweezers.snap | convenience | 1 | $0.25 | 6:31 | best |
| 1:15 | tweezers.snap | convenience | 2 | $0.30 | 7:49 | best |
| 1:41 | carry.apron | friction | 2 | $0.40 | saves 3.1 s a minute | best |
| 3:03 | brush.unlock | unlock | 1 | $3.00 | 3:55 | gate |
| 3:03 | carry.funnel | friction | 1 | $0.30 | saves 2.3 s a minute | best |
| 3:42 | carry.apron | friction | 3 | $0.50 | saves 2.2 s a minute | best |
| 4:04 | carry.funnel | friction | 2 | $0.80 | saves 2.9 s a minute | best |
| 4:04 | legs.walk | friction | 1 | $0.50 | saves 0.5 s a minute | random |
| 4:53 | carry.funnel | friction | 3 | $2.50 | saves 2.6 s a minute | best |
| 5:37 | paper.raise | value | 1 | $3.00 | 5:56 | random |
| 6:16 | carry.apron | friction | 4 | $2.50 | saves 2.4 s a minute | best |
| 6:45 | carry.intake | friction | 1 | $2.00 | saves 0.7 s a minute | random |
| 7:40 | brush.radius | rate | 1 | $3.00 | 7:34 | best |
| 8:06 | brush.radius | rate | 2 | $3.00 | 6:13 | best |
| 8:28 | paper.tileBonus | value | 1 | $3.00 | 6:40 | best |
| 9:02 | brush.radius | rate | 3 | $4.00 | 7:27 | best |
| 9:38 | brush.rate | rate | 1 | $3.00 | 6:47 | best |
| 9:58 | brush.rate | rate | 2 | $3.00 | 7:57 | best |
| 10:39 | brush.radius | rate | 4 | $5.00 | 7:02 | best |
| 11:07 | brush.rate | rate | 3 | $4.00 | 7:37 | best |
| 11:29 | carry.apron | friction | 5 | $4.00 | saves 2.9 s a minute | best |
| 11:49 | carry.funnel | friction | 4 | $4.00 | saves 1.9 s a minute | best |
| 12:26 | legs.permits | convenience | 1 | $6.00 | 8:15 | best |
| 12:59 | carry.intake | friction | 2 | $4.00 | saves 0.6 s a minute | random |
| 13:36 | brush.rate | rate | 4 | $5.00 | 8:36 | best |
| 14:07 | brush.radius | rate | 5 | $10.00 | 9:59 | best |
| 14:23 | paper.tileBonus | value | 2 | $9.00 | 16:50 | best |
| 14:52 | carry.tub | friction | 1 | $10.00 | saves 4.0 s a minute | best |
| 15:33 | brush.rate | rate | 5 | $10.00 | 11:51 | best |
| 15:55 | carry.funnel | friction | 5 | $8.00 | saves 1.4 s a minute | best |
| 16:20 | legs.walk | friction | 2 | $8.00 | saves 0.6 s a minute | best |
| 16:56 | carry.tub | friction | 2 | $12.00 | saves 2.4 s a minute | random |
| 17:25 | paper.raise | value | 2 | $15.00 | 4:25 | best |
| 17:52 | carry.intake | friction | 3 | $10.00 | saves 0.5 s a minute | best |
| 19:16 | paper.cert | cert | 1 | $50.00 | gate | gate |
| 21:06 | crew.ants | unlock | 1 | $50.00 | 5:57 | gate |
| 21:36 | brush.radius | rate | 6 | $15.00 | 5:31 | best |
| 21:36 | crew.colonies | rate | 1 | $50.00 | 5:57 | best |
| 22:28 | legs.skates | friction | 1 | $40.00 | saves 0.6 s a minute | best |
| 23:14 | carry.intake | friction | 4 | $40.00 | saves 0.4 s a minute | best |
| 24:18 | paper.raise | value | 3 | $60.00 | 8:24 | best |
| 24:56 | paper.zoneBonus | value | 1 | $50.00 | 8:55 | random |
| 25:24 | crew.antRate | rate | 1 | $50.00 | 13:34 | best |
| 26:09 | carry.tub | friction | 3 | $50.00 | saves 2.1 s a minute | best |
| 27:10 | legs.permits | convenience | 2 | $50.00 | 42:31 | best |
| 28:00 | paper.raise | value | 4 | $150 | 11:15 | best |
| 28:44 | crew.colonies | rate | 2 | $150 | 12:10 | best |
| 30:30 | paper.cert | cert | 2 | $400 | gate | gate |
| 31:35 | crew.antRate | rate | 2 | $150 | 13:41 | best |
| 32:30 | crew.antRange | convenience | 1 | $150 | 21:54 | best |
| 33:25 | carry.instant | friction | 1 | $150 | saves 2.6 s a minute | best |
| 34:21 | legs.walk | friction | 3 | $150 | saves 0.5 s a minute | best |
| 35:14 | legs.permits | convenience | 3 | $200 | 80:10 | random |
| 36:22 | crew.colonies | rate | 3 | $200 | 10:42 | best |
| 37:17 | crew.antRate | rate | 3 | $250 | 11:43 | best |
| 37:45 | paper.tileBonus | value | 3 | $200 | 18:09 | best |
| 38:35 | carry.tub | friction | 4 | $200 | saves 2.0 s a minute | best |
| 39:15 | scraper.unlock | unlock | 1 | $200 | 6:17 | gate |
| 39:59 | legs.skates | friction | 2 | $200 | saves 0.7 s a minute | random |
| 40:34 | scraper.width | rate | 1 | $200 | 10:34 | best |
| 40:55 | scraper.push | rate | 1 | $200 | 9:25 | best |
| 41:24 | crew.colonies | rate | 4 | $300 | 10:32 | best |
| 42:14 | carry.tub | friction | 5 | $250 | saves 3.0 s a minute | best |
| 42:44 | scraper.push | rate | 2 | $250 | 15:34 | best |
| 43:19 | crew.antRate | rate | 4 | $630 | 15:37 | best |
| 43:49 | carry.hopper | friction | 1 | $250 | saves 3.4 s a minute | best |
| 44:24 | scraper.width | rate | 2 | $250 | 20:38 | random |
| 44:55 | legs.pager | convenience | 1 | $300 | 17:02 | best |
| 46:00 | scraper.push | rate | 3 | $300 | 35:10 | best |
| 46:46 | scraper.width | rate | 3 | $300 | 29:39 | best |
| 47:16 | fork.unlock | convenience | 1 | $400 | 29:11 | best |
| 47:47 | tweezers.speed | rate | 3 | $200 | no gain measured | random |
| 48:18 | scraper.width | rate | 4 | $360 | 26:15 | best |
| 48:48 | fork.range | convenience | 1 | $430 | 77:21 | best |
| 49:18 | legs.walk | friction | 4 | $300 | saves 0.2 s a minute | best |
| 50:14 | crew.antRange | convenience | 2 | $860 | 31:40 | random |
| 50:14 | paper.premium | value | 1 | $250 | no gain measured | random |
| 51:11 | paper.raise | value | 5 | $840 | 9:28 | best |
| 51:42 | crew.colonies | rate | 5 | $640 | 9:47 | best |
| 52:12 | legs.tubePass | convenience | 1 | $620 | 14:00 | best |
| 52:46 | scraper.width | rate | 5 | $630 | 19:15 | random |
| 53:20 | paper.zoneBonus | value | 2 | $650 | 11:58 | best |
| 53:51 | scraper.push | rate | 4 | $620 | 10:33 | best |
| 54:25 | carry.hopper | friction | 2 | $530 | saves 1.5 s a minute | best |
| 54:55 | legs.permits | convenience | 4 | $520 | 56:47 | best |
| 55:25 | paper.tileBonus | value | 4 | $1,100 | 20:19 | best |
| 57:10 | paper.cert | cert | 3 | $3,300 | gate | gate |
| 57:52 | scraper.width | rate | 6 | $1,300 | 13:57 | random |
| 58:47 | carry.hopper | friction | 3 | $2,300 | saves 0.3 s a minute | best |
| 59:20 | paper.premium | value | 2 | $520 | no gain measured | random |
| 60:03 | tweezers.snap | convenience | 3 | $520 | no gain measured | random |
| 60:33 | tweezers.speed | rate | 4 | $2,300 | no gain measured | random |
| 61:08 | legs.skates | friction | 3 | $1,300 | saves 0.6 s a minute | best |
| 62:30 | crew.antRate | rate | 5 | $2,900 | 16:07 | random |
| 63:03 | crew.colonies | rate | 6 | $2,900 | 18:21 | best |
| 64:27 | carry.hookup | unlock | 1 | $7,000 | saves 2.6 s a minute | gate |
| 64:57 | paper.raise | value | 6 | $3,600 | 7:12 | best |
| 65:38 | paper.tips | value | 1 | $3,900 | 15:29 | best |
| 66:44 | legs.permits | convenience | 5 | $4,700 | 259:14 | best |
| 68:32 | carry.hookupRange | convenience | 1 | $7,200 | 174:41 | best |
| 70:19 | carry.hopper | friction | 4 | $7,300 | saves 1.6 s a minute | best |
| 71:56 | legs.walk | friction | 5 | $6,000 | saves 1.0 s a minute | best |
| 74:41 | vac.unlock | unlock | 1 | $14,000 | 17:38 | gate |
| 77:05 | crew.bots | unlock | 1 | $15,000 | 43:02 | gate |
| 79:24 | paper.cert | cert | 4 | $19,000 | gate | gate |
| 80:43 | crew.antRange | convenience | 3 | $9,900 | 27:00 | best |
| 81:14 | crew.antRate | rate | 6 | $10,000 | 22:45 | best |
| 81:44 | tweezers.snap | convenience | 4 | $11,000 | no gain measured | random |
| 82:34 | paper.tileBonus | value | 5 | $10,000 | 23:27 | best |
| 83:45 | tweezers.speed | rate | 5 | $8,000 | no gain measured | random |
| 84:33 | crew.colonies | rate | 7 | $13,000 | 36:56 | best |
| 85:44 | carry.hookupRange | convenience | 2 | $13,000 | 91:55 | best |
| 86:39 | carry.hopper | friction | 5 | $13,000 | saves 0.5 s a minute | best |
| 87:47 | vac.suction | rate | 1 | $15,000 | 19:27 | best |
| 88:28 | legs.skates | friction | 4 | $13,000 | saves 0.4 s a minute | best |
| 90:58 | paper.cert | cert | 5 | $68,000 | gate | gate |
| 91:47 | vac.cone | convenience | 1 | $15,000 | 32:02 | random |
| 92:47 | vac.range | convenience | 1 | $15,000 | 27:48 | best |
| 93:39 | tweezers.multi | rate | 1 | $3,600 | no gain measured | random |
| 94:10 | vac.range | convenience | 2 | $20,000 | 31:27 | best |
| 94:41 | legs.zipline | convenience | 1 | $16,000 | 39:18 | best |
| 95:41 | vac.cone | convenience | 2 | $20,000 | 30:54 | best |
| 96:22 | crew.antRange | convenience | 4 | $25,000 | 21:10 | best |
| 97:34 | fork.range | convenience | 2 | $25,000 | 106:20 | best |
| 98:05 | vac.suction | rate | 2 | $26,000 | 14:47 | best |
| 99:03 | crew.fleet | rate | 1 | $26,000 | 33:06 | best |
| 100:10 | paper.raise | value | 7 | $30,000 | 11:15 | best |
| 101:09 | paper.zoneBonus | value | 3 | $30,000 | 23:08 | best |
| 102:07 | vac.suction | rate | 3 | $34,000 | 16:16 | best |
| 102:37 | paper.tips | value | 2 | $30,000 | 21:54 | best |
| 103:57 | crew.posts | unlock | 1 | $70,000 | 40:51 | gate |
| 105:04 | legs.permits | convenience | 6 | $20,000 | 233:00 | best |
| 105:54 | crew.fleet | rate | 2 | $30,000 | 20:29 | best |
| 106:51 | vac.range | convenience | 3 | $30,000 | 32:22 | best |
| 107:53 | vac.range | convenience | 4 | $30,000 | 32:04 | best |
| 108:49 | vac.cone | convenience | 3 | $30,000 | 44:32 | best |
| 109:55 | carry.hookupRange | convenience | 3 | $30,000 | 86:23 | best |
| 110:47 | vac.cone | convenience | 4 | $40,000 | 46:13 | random |
| 111:30 | vac.suction | rate | 4 | $40,000 | 19:45 | best |
| 112:28 | vac.suction | rate | 5 | $40,000 | 15:59 | best |
| 113:29 | vac.suction | rate | 6 | $40,000 | 17:31 | best |
| 114:10 | crew.fleet | rate | 3 | $80,000 | 45:38 | random |
| 114:10 | paper.premium | value | 3 | $5,000 | no gain measured | random |
| 114:51 | crew.botSpeed | rate | 1 | $40,000 | 20:20 | best |
| 115:41 | crew.botWidth | rate | 1 | $40,000 | 13:37 | best |
| 116:23 | paper.premium | value | 4 | $20,000 | no gain measured | random |
| 116:53 | vac.range | convenience | 5 | $50,000 | 23:15 | random |
| 117:56 | paper.cert | cert | 6 | $205,000 | gate | gate |
| 118:39 | crew.postRadius | convenience | 1 | $100,000 | 18:05 | best |
| 119:26 | paper.raise | value | 8 | $150,000 | 13:08 | best |
| 119:56 | legs.permits | convenience | 7 | $80,000 | 239:03 | best |
| 120:54 | crew.postCount | rate | 1 | $100,000 | 42:56 | best |
| 121:53 | crew.planner | convenience | 1 | $80,000 | 17:25 | best |
| 122:59 | carry.hookupRange | convenience | 4 | $120,000 | 100:20 | best |
| 124:26 | paper.tips | value | 3 | $200,000 | 36:56 | random |
| 125:52 | crew.botWidth | rate | 2 | $380,000 | 40:02 | best |
| 126:53 | crew.antRange | convenience | 5 | $350,000 | 68:11 | best |
| 130:29 | crew.postRadius | convenience | 2 | $550,000 | 74:59 | best |
| 134:07 | tweezers.multi | rate | 2 | $15,000 | no gain measured | random |
| 134:07 | paper.seniority | value | 1 | $700,000 | 33:35 | best |
| 137:31 | ride.unlock | unlock | 1 | $550,000 | 20:53 | gate |
| 139:46 | paper.seniority | value | 2 | $700,000 | 22:42 | best |
| 141:52 | ride.speed | rate | 1 | $700,000 | 57:01 | best |
| 143:55 | carry.rideHopper | friction | 1 | $600,000 | saves 2.4 s a minute | best |
| 145:52 | paper.raise | value | 9 | $750,000 | 24:21 | best |
| 148:06 | carry.rideHopper | friction | 2 | $700,000 | saves 1.4 s a minute | best |
| 150:07 | fork.needle | convenience | 1 | $2,500 | 0:27 | random |
| 150:40 | ride.deck | rate | 1 | $750,000 | 47:53 | best |
| 152:18 | ride.deck | rate | 2 | $750,000 | 46:41 | best |
| 156:16 | paper.cert | cert | 7 | $1,300,000 | gate | gate |
| 158:16 | paper.seniority | value | 3 | $950,000 | 17:40 | best |
| 159:39 | crew.postCount | rate | 2 | $850,000 | 87:40 | best |
| 161:18 | crew.postPull | rate | 1 | $850,000 | 62:51 | best |
| 162:43 | ride.speed | rate | 2 | $900,000 | 22:43 | best |
| 164:22 | crew.fleet | rate | 4 | $1,200,000 | 27:09 | best |
| 166:08 | paper.cert | cert | 8 | $3,000,000 | gate | gate |
| 167:12 | crew.postPull | rate | 2 | $1,200,000 | 8:56 | best |
| 168:15 | tweezers.multi | rate | 3 | $30,000 | no gain measured | random |
| 168:48 | ride.deck | rate | 3 | $1,200,000 | 27:33 | best |
| 169:37 | carry.rideHopper | friction | 3 | $1,200,000 | saves 1.6 s a minute | best |
| 170:59 | crew.botWidth | rate | 3 | $1,300,000 | 42:09 | best |
| 172:11 | ride.speed | rate | 3 | $1,400,000 | 24:47 | best |
| 173:15 | tweezers.speed | rate | 6 | $25,000 | no gain measured | random |
| 173:15 | paper.premium | value | 5 | $30,000 | no gain measured | random |
| 173:45 | crew.postRadius | convenience | 3 | $1,400,000 | 23:00 | best |
| 174:22 | crew.botSpeed | rate | 2 | $1,500,000 | 24:36 | best |
| 175:14 | crew.postRadius | convenience | 4 | $1,400,000 | 24:38 | random |
| 176:22 | crew.postPull | rate | 3 | $1,600,000 | 54:50 | best |
| 177:46 | crew.botSpeed | rate | 3 | $1,800,000 | 26:25 | best |
| 179:10 | fork.readout | convenience | 1 | $150,000 | 5:25 | best |
| 179:40 | carry.rideHopper | friction | 4 | $2,800,000 | saves 1.4 s a minute | best |
| 181:20 | paper.raise | value | 10 | $4,400,000 | 28:31 | best |
| 183:59 | fork.range | convenience | 3 | $4,500,000 | 267:59 | best |
| 187:42 | crew.flies | unlock | 1 | $5,500,000 | 17:39 | gate |
| 188:25 | crew.postCount | rate | 3 | $4,800,000 | 6:55 | random |
| 189:58 | paper.cert | cert | 9 | $10,000,000 | gate | gate |
| 192:25 | paper.raise | value | 11 | $5,200,000 | 26:37 | best |
| 194:11 | legs.permits | convenience | 8 | $3,500,000 | 273:17 | random |
| 194:42 | crew.swarm | rate | 1 | $5,500,000 | 53:54 | best |
| 197:42 | crew.swarm | rate | 2 | $5,500,000 | 83:04 | best |
| 200:14 | carry.hookupRange | convenience | 5 | $6,500,000 | 184:00 | best |
| 201:51 | paper.seniority | value | 4 | $7,000,000 | 15:38 | best |
| 204:27 | carry.rideHopper | friction | 5 | $6,500,000 | saves 0.9 s a minute | best |
| 207:28 | crew.flag | unlock | 1 | $9,000,000 | 60:11 | gate |
| 209:30 | crew.postPull | rate | 4 | $8,500,000 | 58:52 | random |
| 212:08 | crew.fleet | rate | 5 | $8,500,000 | 28:20 | best |
| 214:05 | crew.swarm | rate | 3 | $8,500,000 | 66:52 | best |
| 214:57 | crew.swarm | rate | 4 | $8,500,000 | 47:44 | best |
| 215:48 | crew.postRadius | convenience | 5 | $18,000,000 | 30:20 | best |
| 217:06 | carry.rideHopper | friction | 6 | $8,500,000 | saves 1.2 s a minute | best |
| 217:36 | crew.swarm | rate | 5 | $9,000,000 | 53:20 | random |
| 218:06 | crew.swarm | rate | 6 | $10,000,000 | 57:29 | best |
| 219:08 | paper.seniority | value | 5 | $22,000,000 | 23:04 | best |
| 222:11 | crew.postCount | rate | 4 | $24,000,000 | 69:04 | best |
| 224:39 | paper.seniority | value | 6 | $28,000,000 | 36:04 | best |
| 226:05 | paper.raise | value | 12 | $26,000,000 | 38:53 | best |
| 227:31 | paper.tips | value | 4 | $26,000,000 | 29:18 | best |
| 231:07 | fan.unlock | unlock | 1 | $14,000,000 | 3:39 | gate |
| 232:03 | fan.width | rate | 1 | $26,000,000 | 41:31 | best |
| 234:09 | fan.width | rate | 2 | $33,000,000 | 53:09 | random |
| 236:08 | fan.length | rate | 1 | $32,000,000 | 35:01 | best |
| 239:18 | fan.length | rate | 2 | $38,000,000 | 43:33 | best |
| 240:23 | paper.seniority | value | 7 | $62,000,000 | 37:59 | best |
| 241:37 | fan.cooldown | rate | 1 | $48,000,000 | 35:23 | random |
| 243:31 | fan.cooldown | rate | 2 | $55,000,000 | 27:57 | best |
| 245:24 | paper.raise | value | 13 | $60,000,000 | 31:13 | best |
| 246:15 | paper.seniority | value | 8 | $62,000,000 | 20:15 | best |
| 247:35 | paper.seniority | value | 9 | $65,000,000 | 15:27 | best |

Median gap between purchases: 33 s in the first 30 minutes, 58 s after. Median payback of the levels whose worth is income: 19:45.

## What the model players assume

Every band is measured against a model player, so these figures are part of the specification. They are the brief's own (docs/SPEC.md, "Pacing and balance bands"), pinned by `tests/tools/yardstick.test.ts`; none was moved while tuning. **They are assumptions: no person has been timed yet.** A person's run log (docs/PLAYTEST.md) is what will replace them.

| | Steady active (the reference) | Fast expert | Casual |
|---|---|---|---|
| Share of a tool's raw rate achieved (aim, reach, moving between patches) | 75% | 95% | 60% |
| Width lost to overlap between lanes and strokes | 15% | 5% | 25% |
| Extra distance walked over the shortest path | 10% | none | 25% |
| A visit to the catalog | 5 s and 3 s a purchase | 2 s and 1 s a purchase | 10 s and 5 s a purchase |
| A pause to read at the first sight of a new tool, crew type or system | 15 s | 5 s | 30 s |
| Idle | 5%: 3 s of every minute, in one go | never | 15%: 9 s of every minute, in one go |
| What it buys | an unlock or a certificate it can afford; it saves for one under 90 s of income away; otherwise the best payback among affordable items four times in five, any affordable item the fifth time | always the best payback; it saves up to 3 minutes of income for a better buy | the cheapest affordable item |
| Tickets | those that lie in the area it works; the rest are swapped when a swap is free | only those that pay for their time (for a player who takes no detours, those in the area it works) | every ticket offered, worked towards |
| Finds | as they turn up, and with the fork, within 60 m | as they turn up, and with the fork, within 60 m | as they turn up, within 30 m |

The other players of the matrix (best payback; cheapest first; random purchases; saver (hoards for the next tool); far-zone rusher; no crew; crew manager (no hand tools after 1:00); completionist (every ticket and find)) have the reference's hands. The first six differ in what they buy, and the far-zone rusher also works the newest zone first. The crew manager buys as the reference does until minute 60; then it puts its hand tools down and buys only crew and paperwork. The completionist buys as the reference does, works towards every ticket and goes after every find.

What the brief's table leaves open, and how it is played (`tools/balance/bot.ts`; D35, D52, D136, D156, D164):

- **It never searches, hesitates or misses.** On foot the model turns and aims at once, it knows where every sprinkle lies, and it goes to the nearest tile with work left, in the oldest certified zone that has any (the far-zone rusher: the newest). Only the Glazier turns as slowly as it does for a person. What a person loses by looking round, aiming and deciding has to fit inside the share and the idle time of the table; nobody has measured whether it does.
- The share is a ration: tool work beyond it is not done, and at most 3 s of it can be saved up while walking to the next patch. The extra distance is a slower pace on the way. Longer ways are sprinted.
- Shopping, the map, reading, placing and idling are done standing still. A visit to the catalog that buys nothing costs nothing: the model opens it only when there is something it would buy. A visit to the map costs what a visit to the catalog does, each change on it counted as a purchase; placing something in the world, and picking up a find, cost the seconds of one purchase (3 s for the reference). What can wait on the map is done at most every 60 s.
- Until it owns the pager it shops at the Pass, whenever it empties its pouch there, and from elsewhere when the way there and back is at most 15% of the time since its last visit. With the pager it shops where it stands, at most every 30 s.
- Perks are taken at the Pass, each player in a fixed order of its own (`PERK_TASTE` in `tools/balance/policies.ts`): a perk changes a rule and shows no payback to choose by. The casual and the cheapest-first player take the cheapest, the random player any.
- A new inlet is set down where the player works when the nearest one is over 6 m away; one with no work left within 12 m of it is moved there when the nearest is over 15 m away. With the hookup both are done when the player is 3 m short of the end of the hose's reach.
- A trip over 20 m goes by tube or zipline when that saves 25% of it, 3 s of boarding counted.
- A housefly is walked over to within 10 m. A find whose place is known is fetched from as far as the table says. With the fork's needle a look of 1.5 s is taken every 90 s of work (the completionist: every 45 s), and a find that is felt is walked to and dug out.
- The fan is called as often as the share allows, at the place it takes the most, when that is at least 35% of a full gust.
- A purchase whose benefit is not income has a stated worth, as the brief asks: levels that save walking, carrying or pouring are worth the seconds a minute they save, and the rest (the fork, the pager, tube travel, the zipline, inlet permits, reach) a share of the player's time written beside them in `src/content/catalog.ts` (D37, D107).
- The fifth purchase in five, and what it is, are a coin's: each player that flips one plays every seed three times, with throws 0, 1 and 2 of it (D237).
- Nobody leaves the page, so nobody has away progress, and nobody puts a perk back.

Rules of steering that were added while tuning (D165, D184, D188, D211). They came up while the falls of the removal rate were being looked into, and were kept because without them the model wasted time that a player who looks at the donut or the map would not:

- The Glazier passes by a lane with less than 35% of its glaze still covered, and spaces its lanes by what the deck and the swarm beside it clear together. It plans up to 16 rows of tiles and 24 tiles either side, on tiles with at least 60% of their sprinkles; what it leaves goes to the crew.
- A player with no colony and no post clears on foot what is left of a zone when that is 120 s of work or less, before the Glazier drives on.
- A colony, a post or the flag goes to the fullest of 16 spots that would do.
- Once the Glazier is the best tool, an order for sprinkles plucked by hand is filled on the nearest tile with at least 60% of them left, not in the Glazier's wake.

Two more were taken out again, because they had been chosen by the figure of a band (D456, D469): crew only where two minutes of work lay, and the first stretch for the Glazier that cleared half its rate.

## What was changed while tuning

In the order it was done; each decision in docs/DECISIONS.md has the figures before and after, and what was tried and rejected. The figures of a row are those of its day: a later row may have moved them again. What the game holds today is in `src/content/`; the table after this one sets the brief's starting values that moved beside today's.

| Decision | What changed | Why |
|---|---|---|
| D34 | Every price fitted to a planned minute of purchase; the fit moves prices, never the model players | the brief gives the first price and the size of the last, and leaves the rest to be fitted |
| D49 | The scraper is cheap and waits for the bus tub (its fourth level) | a later level never costs less than an earlier one, so a dear scraper would have made each of its own levels dear |
| D93, D107 | Early levels priced again; levels that save the player's time judged by the seconds they save, not by payback | the first half hour paid back in 10 to 11 minutes at the median, some levels in over an hour |
| D106, D109 | The vac opens at 650 a second (500 in the brief), the Glazier 3.3 m wide at 5.6 m/s (2.5 m at 4.5 m/s); 36 prices fitted again | each opened level with the full tool before it, not 1.5 times ahead |
| D121 | 25 rows of the second hour priced again | the vac, busbots, posts and Glazier came a few minutes before their planned times |
| D130 | The vac's suction levels 2 to 6 dearer | popping candy pays in lumps, and they paid back too fast |
| D143, D147 | Three estimates of payback corrected; the tip jar, the tile and zone bonuses, a scraper level, the posts and the zone 6 certificate priced again; two requirements moved | paybacks over three times their half hour's median on the house seed, 11 and 33; 18 minutes with nothing new on seed 33 |
| D159, D161, D163, D166 | The late catalog in fewer, bigger levels; seniority, a second pay item; the second half planned again round the arrivals the brief names | late levels of a tenth paid back in 50 to 150 minutes at any price; purchases came in bunches |
| D162, D163 | A party order for each new zone, worth 9 stars, and the deck dealt from the top | the reference earned 90% and more of a complete run's stars; the brief says two thirds to three quarters |
| D185, D220 | The flag states a worth of 5% of income, and costs $8M instead of $15M | the best-payback player never bought it; then it was an outlier |
| D187 | The Glazier's levels a tenth each and the swarm's smaller; zones 8 to 10 pay 12% less; prices fitted again | the bell came at 4:03 to 4:07 |
| D189 | The zone 6 certificate $80,000 to $70,000 | 17 minutes with nothing new on the house seed |
| D199 | Milestones at 1,250,000 and at 45% | 1,000,000 to 1,500,000 took up to 16 minutes |
| D221, D222 | The last tickets come round one at a time; tips of 30 s from the Glazier's order on, hand orders apart | tickets paid two fifths of the income of the last half hour before 4:00 |
| D223, D224, D226 | The top levels of the crew and the Glazier a little smaller; the late prices fitted again | over 80% was gone at 4:00 on four seeds of five |
| D239, D242, D243, D244, D245 | The posts, the route planner, the Glazier, the fork's needle and readout, the flies, the flag and the fan go on sale when a share of the donut is clear, not as soon as there is money for them | bought by price alone they came in bunches, with up to 20 minutes of nothing new between, most of them from 2:06 to 2:46 |
| D239 | Zones 6 to 10 pay less again, $0.28 to $4.00 a sprinkle | the last two hours earned too much for the share at 4:00 and the bell |
| D239, D241 | Four ticket orders became tile orders | hand levels bought for a hand order paid back in up to 5 hours; two find orders came before the needle they need |
| D240 | The tweezers pluck 3.2 to 7.4 a second in six levels | a faster ladder took the full tweezers past the brief's "3 to 25" a second |
| D246 | Certificates 5 to 8, seniority, two busbot levels and two of the swarm priced again | the middle of the run was about two minutes fast |
| D247 | The milestone at 15% moved to 16% | 15% to 20% took over 15 minutes on one run in thirty |
| D250 | Holes in the late price ladder filled | the longest gap of the best-payback player sat at 4 minutes |
| D463 | The vac pulls its full rate; two finds that did nothing give something; Instant Deposit asks for every intake level | faults, not tuning, but the runs moved |
| D469 | 59 prices in 24 rows fitted again, without the model's two chosen habits; the swarm's steps even; the fan $14M, its levels dearer | the payback medians had leaned on the habits |

| | The brief's starting value | Now |
|---|---|---|
| What a sprinkle pays, zones 6 to 10 (zones 1 to 5 as the brief has them) | $0.30, $0.60, $1.25, $2.50, $5.00 | $0.28, $0.56, $1.04, $1.85, $4.00 |
| The whole donut before multipliers, by the zones' shares | about $81 million | $64.0 million |
| The crumb vac as it opens | 500 sprinkles a second | 650 |
| The Glazier as it opens | 2.5 m wide at 4.5 m/s | 3.3 m wide at 5.6 m/s |
| Levels of the Glazier's width and speed | 6 and 5 | 3 and 3 |
| Levels of the fan's length, width and cooldown | 4, 4 and 5 | 2, 2 and 2 |
| Levels of the busbots' number, width and speed | 7, 5 and 5 | 5, 3 and 3 |
| Levels of the posts' number, reach and pull | 7, 5 and 5 | 4, 5 and 4 |
| Levels that raise the pay of every sprinkle | 8 raises | 13 raises and 9 of seniority |
| Purchases in the catalog | about 240 | 231 |
| A ticket's tip, before the tip jar | 30 to 60 s of income | 30 to 50 s |

No limit the brief states was moved. Where its words leave a reading open, these were chosen:

- "About minute 20" is 22:00 at the latest (D50).
- "A minute or two at the start" is the median of the first five minutes; a half hour counts when the run covers all of it (D108).
- The 4-minute ceiling between purchases is held by the best-payback policy, as the brief words it; the reference's longest gap is shown (D186).
- A payback is asked only of levels that earn (D198).
- A zone is new when it opens, not when it is finished; the major milestones are the tenths and the countdown (D199).
- "Rises smoothly" is no half hour a fifth below the highest before it; "about 40 minutes" is 44 at most (D207).
- "About 1.5 times ahead" is read on the tools' rates, at least 1.35, and never behind in play (D212).
- The rise of the payback medians and of the removal rate is read on the five seeds together (the user's answers) (D216, D228).
- Where a coin decides, a band is met on a seed when two of its three runs meet it (the user's answer) (D237).

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| expert house share.0:30 | 0.305% | 0.301% |
| expert house share.1:00 | 2.180% | 2.325% |
| expert 11 share.1:00 | 2.205% | 2.184% |
| expert 22 share.1:00 | 2.345% | 2.375% |
| expert 33 share.0:30 | 0.308% | 0.307% |
| expert 33 share.1:00 | 2.261% | 2.615% |
| expert 44 share.1:00 | 2.253% | 2.290% |
| expert house finish | 3:28:38 | 3:27:53 |
| expert 11 finish | 3:22:58 | 3:29:31 |
| expert 22 finish | 3:24:58 | 3:25:29 |
| expert 33 finish | 3:29:15 | 3:22:03 |
| expert 44 finish | 3:22:17 | 3:24:48 |
| casual house finish | 6:13:54 | 6:11:25 |
| casual 11 finish | 6:11:50 | 6:11:49 |
| casual 22 finish | 6:24:01 | 6:17:08 |
| casual 33 finish | 6:15:59 | 6:09:04 |
| casual 44 finish | 6:17:34 | 6:12:58 |
| cheapest house finish | 4:35:52 | 4:35:18 |
| cheapest 11 finish | 4:35:25 | 4:34:43 |
| cheapest 22 finish | 4:38:36 | 4:38:07 |
| cheapest 33 finish | 4:33:36 | 4:32:46 |
| cheapest 44 finish | 4:34:23 | 4:33:18 |
| random house finish | 4:40:18 · 4:34:21 · 4:35:34 | 4:40:18 · 4:34:21 · 4:33:45 |
| random 11 finish | 4:43:50 · 4:42:02 · 4:39:13 | 4:41:32 · 4:42:02 · 4:39:13 |
| random 22 finish | 4:40:56 · 4:38:45 · 4:44:01 | 4:40:11 · 4:36:53 · 4:43:25 |
| random 33 finish | 4:36:15 · 4:36:19 · 4:40:24 | 4:36:15 · 4:35:18 · 4:40:07 |
| random 44 finish | 4:42:34 · 4:42:50 · 4:31:28 | 4:41:53 · 4:41:57 · 4:31:26 |
| completionist house finish | 4:20:31 · 4:20:36 · 4:18:23 | 4:20:22 · 4:20:18 · 4:18:27 |
| completionist 11 finish | 4:16:07 · 4:23:25 · 4:17:29 | 4:14:45 · 4:23:04 · 4:16:48 |
| completionist 22 finish | 4:23:14 · 4:23:20 · 4:20:20 | 4:22:45 · 4:22:44 · 4:19:43 |
| completionist 33 finish | 4:18:46 · 4:19:37 · 4:20:14 | 4:18:18 · 4:19:26 · 4:20:12 |
| completionist 44 finish | 4:18:18 · 4:20:07 · 4:19:56 | 4:17:40 · 4:20:03 · 4:19:56 |
