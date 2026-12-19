# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at 5:30:00 (the reference and the expert), 7:00:00 (the casual player) or 10:00:00 (the policies of the matrix), past the latest finish its band allows (D158).
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Two of three (D237): every player whose run depends on its coin (steady, random, saver, rusher, nocrew, manager, completionist) plays draws 0, 1, 2 of its coin on every seed, and a band judged on one seed's run is met there when at least two of that seed's three runs meet it; a band read on the seeds pooled is pooled at each draw and met when at least two of the three draws' pools meet it. The players that flip no coin (expert, casual, best, cheapest) play one run, which is every draw of theirs; a finishing band sets it against each of the reference's three runs.
- Gated bands: **1 missed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
- CSV: `docs/balance/runs.csv` (one row per run), `purchases.csv` (with the reason for each), `samples.csv` (one row a minute), `policies.csv` (the matrix against the reference), `summary.csv`. The previous report is kept as `docs/balance/BALANCE.previous.md`.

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
| share removed at 2:00 between 4% and 10% | 7.790% · 7.682% · 7.353% (3 of 3) | 7.940% · 7.980% · 7.439% (3 of 3) | 7.330% · 7.624% · 7.225% (3 of 3) | 8.501% · 8.506% · 8.203% (3 of 3) | 7.369% · 7.121% · 8.477% (3 of 3) | met |
| share removed at 3:00 between 18% and 34% | 30.421% · 29.697% · 28.446% (3 of 3) | 31.255% · 29.214% · 30.778% (3 of 3) | 29.174% · 29.704% · 29.596% (3 of 3) | 32.028% · 31.944% · 31.527% (3 of 3) | 27.432% · 28.478% · 30.939% (3 of 3) | met |
| share removed at 4:00 between 55% and 80% | 76.031% · 76.364% · 72.627% (3 of 3) | 78.775% · 72.741% · 74.403% (3 of 3) | 75.362% · 73.298% · 76.149% (3 of 3) | 78.775% · **80.265%** · 78.757% (2 of 3) | 73.920% · 74.417% · 77.309% (3 of 3) | met |
| the finish (the bell) between 4:15 and 5:00 | 4:20:36 · 4:21:18 · 4:24:07 (3 of 3) | 4:17:49 · 4:25:30 · 4:23:30 (3 of 3) | 4:23:06 · 4:25:45 · 4:21:49 (3 of 3) | 4:18:33 · 4:17:29 · 4:18:45 (3 of 3) | 4:25:04 · 4:24:47 · 4:20:02 (3 of 3) | met |
| player's own work at least 40% of all sprinkles removed (crew and small moments included) in every 30-minute window | 55.8% (from 23 min) · 59.7% (from 111 min) · 57.4% (from 112 min) (3 of 3) | 58.0% (from 23 min) · 57.5% (from 109 min) · 55.6% (from 26 min) (3 of 3) | 58.2% (from 26 min) · 59.1% (from 27 min) · 61.2% (from 109 min) (3 of 3) | 61.8% (from 25 min) · 58.8% (from 105 min) · 59.9% (from 108 min) (3 of 3) | 58.7% (from 27 min) · 59.9% (from 113 min) · 55.6% (from 108 min) (3 of 3) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 33 s · 32 s · 32 s (3 of 3) | 34 s · 34 s · 34 s (3 of 3) | 34 s · 35 s · 35 s (3 of 3) | 33 s · 30 s · 32 s (3 of 3) | 33 s · 33 s · 31 s (3 of 3) | met |
| median gap between purchases 90 s or less from 0:30 to 3:00 | 54 s · 51 s · 52 s (3 of 3) | 52 s · 54 s · 53 s (3 of 3) | 55 s · 53 s · 53 s (3 of 3) | 51 s · 53 s · 53 s (3 of 3) | 55 s · 55 s · 52 s (3 of 3) | met |
| median gap between purchases 120 s or less from 3:00 until the catalog is bought out | 83 s · 95 s · 108 s (3 of 3) | 97 s · 109 s · 98 s (3 of 3) | 101 s · 118 s · 100 s (3 of 3) | 95 s · 99 s · 99 s (3 of 3) | 104 s · 107 s · 85 s (3 of 3) | met |
| longest gap between purchases until the catalog is bought out (shown; the 4-minute ceiling is held by the best-payback policy) *(reported)* | **4:01** · **4:12** · **4:14** (0 of 3) | **4:11** · 3:41 · 3:58 (2 of 3) | **4:13** · **4:03** · **4:15** (0 of 3) | 3:46 · 3:31 · 3:58 (3 of 3) | **4:03** · 3:40 · 3:52 (2 of 3) | not met on house, 22 (reported) |
| the catalog bought out, the last purchase between 75% and 92% of the donut | 231 of 231 levels; the last at 4:05:56, 83.159% · 231 of 231 levels; the last at 4:07:14, 83.994% · 231 of 231 levels; the last at 4:10:29, 83.521% (3 of 3) | 231 of 231 levels; the last at 4:04:34, 83.728% · 231 of 231 levels; the last at 4:12:16, 85.370% · 231 of 231 levels; the last at 4:10:17, 84.550% (3 of 3) | 231 of 231 levels; the last at 4:09:11, 83.485% · 231 of 231 levels; the last at 4:13:04, 86.767% · 231 of 231 levels; the last at 4:07:58, 83.173% (3 of 3) | 231 of 231 levels; the last at 4:04:38, 85.163% · 231 of 231 levels; the last at 4:02:23, 82.387% · 231 of 231 levels; the last at 4:05:52, 85.705% (3 of 3) | 231 of 231 levels; the last at 4:10:57, 84.237% · 231 of 231 levels; the last at 4:09:24, 83.153% · 231 of 231 levels; the last at 4:03:49, 81.571% (3 of 3) | met |
| something new: median gap 8 minutes or less | 4:54 · 4:34 · 4:44 (3 of 3) | 4:42 · 5:05 · 5:10 (3 of 3) | 4:53 · 5:18 · 4:31 (3 of 3) | 4:45 · 5:06 · 4:42 (3 of 3) | 4:39 · 4:53 · 4:55 (3 of 3) | met |
| something new: no gap longer than 15 minutes | 13:10 · 12:36 · **15:00** (2 of 3) | 12:33 · **16:04** · 13:07 (2 of 3) | 13:18 · **15:30** · 11:45 (2 of 3) | **15:13** · 12:45 · 11:48 (2 of 3) | 13:46 · 12:53 · 13:12 (3 of 3) | met |
| a milestone at least every 15 minutes until the countdown (the shortest gap shown beside) | longest 13:10 (50% to 60%, 3:29:28 to 3:42:38); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 12:36 (50% to 60%, 3:30:24 to 3:42:59); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 11:54 (60% to 70%, 3:45:56 to 3:57:50); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) | longest 12:33 (50% to 60%, 3:28:53 to 3:41:26); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:55 (16% to 20%, 2:28:15 to 2:41:10); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 12:17 (50% to 60%, 3:31:40 to 3:43:57); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) | longest 13:26 (100,000 to 200,000, 0:42:26 to 0:55:52); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:24 (50% to 60%, 3:33:04 to 3:45:28); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 11:54 (300,000 to 500,000, 1:00:23 to 1:12:17); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) | longest 11:49 (60% to 70%, 3:39:55 to 3:51:43); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 12:00 (50% to 60%, 3:27:25 to 3:39:25); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:15 (16% to 20%, 2:26:45 to 2:38:59); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) | longest 12:13 (50% to 60%, 3:34:42 to 3:46:55); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 12:53 (50% to 60%, 3:33:39 to 3:46:31); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 11:54 (50% to 60%, 3:30:32 to 3:42:26); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) | met |
| no gap under 5 minutes until the countdown where a threshold was chosen for the curve (the brief's own 1-2-5 rungs and tenths may come faster) | shortest 6:13 (45% to 50%, 3:23:15 to 3:29:28) · shortest 6:09 (1,250,000 to 1,500,000, 1:36:10 to 1:42:18) · shortest 6:22 (40% to 45%, 3:20:52 to 3:27:14) (3 of 3) | shortest 6:31 (1,250,000 to 1,500,000, 1:33:56 to 1:40:27) · shortest 6:35 (1,250,000 to 1,500,000, 1:34:58 to 1:41:33) · shortest 6:39 (1,250,000 to 1,500,000, 1:35:36 to 1:42:16) (3 of 3) | shortest 6:34 (1,250,000 to 1,500,000, 1:37:40 to 1:44:13) · shortest 6:36 (500,000 to 700,000, 1:12:26 to 1:19:02) · shortest 6:42 (1,250,000 to 1,500,000, 1:37:53 to 1:44:35) (3 of 3) | shortest 6:01 (1,250,000 to 1,500,000, 1:35:19 to 1:41:20) · shortest 6:39 (200,000 to 300,000, 0:52:40 to 0:59:19) · shortest 6:32 (200,000 to 300,000, 0:53:27 to 0:59:59) (3 of 3) | shortest 6:11 (1,250,000 to 1,500,000, 1:37:16 to 1:43:27) · shortest 6:23 (45% to 50%, 3:27:16 to 3:33:39) · shortest 6:08 (1,250,000 to 1,500,000, 1:33:16 to 1:39:24) (3 of 3) | met |
| no payback under 20 s at purchase | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 94.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | met |
| median payback a minute or two at the start (first 5 minutes) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · **4:07** · 97.4 s (2 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | met |
| median payback rises smoothly by half hour (none more than a fifth below the highest before it), to no more than about 40 minutes (at most 44), on this seed alone (shown: the matrix gates the five seeds pooled, D216) *(reported)* | **0-30: 7:27; 30-60: 13:41; 60-90: 19:59; 90-120: 18:55; 120-150: 44:21; 150-180: 33:24; 180-210: 43:29; 210-240: 37:22** · **0-30: 7:34; 30-60: 12:09; 60-90: 21:26; 90-120: 19:10; 120-150: 42:35; 150-180: 36:31; 180-210: 46:34; 210-240: 39:24** · **0-30: 6:44; 30-60: 13:06; 60-90: 21:33; 90-120: 20:39; 120-150: 34:20; 150-180: 46:14; 180-210: 48:17; 210-240: 46:12** (0 of 3) | **0-30: 6:57; 30-60: 14:01; 60-90: 17:47; 90-120: 19:38; 120-150: 37:55; 150-180: 45:20; 180-210: 38:49; 210-240: 39:59** · **0-30: 8:12; 30-60: 12:39; 60-90: 20:11; 90-120: 19:00; 120-150: 45:47; 150-180: 49:31; 180-210: 39:14; 210-240: 42:28** · **0-30: 7:30; 30-60: 14:55; 60-90: 23:00; 90-120: 20:59; 120-150: 37:55; 150-180: 42:55; 180-210: 46:30; 210-240: 43:53** (0 of 3) | **0-30: 6:43; 30-60: 12:28; 60-90: 18:10; 90-120: 18:55; 120-150: 36:59; 150-180: 46:54; 180-210: 40:02; 210-240: 35:55** · **0-30: 7:11; 30-60: 15:12; 60-90: 20:12; 90-120: 19:17; 120-150: 38:04; 150-180: 39:44; 180-210: 42:55; 210-240: 49:08** · **0-30: 7:03; 30-60: 13:34; 60-90: 19:09; 90-120: 19:41; 120-150: 32:27; 150-180: 48:49; 180-210: 45:51; 210-240: 39:12** (0 of 3) | **0-30: 7:16; 30-60: 14:01; 60-90: 21:45; 90-120: 19:25; 120-150: 37:51; 150-180: 42:04; 180-210: 35:15; 210-240: 32:38** · **0-30: 6:57; 30-60: 13:21; 60-90: 22:16; 90-120: 19:18; 120-150: 38:32; 150-180: 35:22; 180-210: 38:48; 210-240: 30:33** · **0-30: 8:01; 30-60: 13:29; 60-90: 20:43; 90-120: 19:23; 120-150: 37:27; 150-180: 46:31; 180-210: 42:43; 210-240: 43:28** (0 of 3) | **0-30: 7:19; 30-60: 13:29; 60-90: 20:36; 90-120: 19:01; 120-150: 43:46; 150-180: 40:16; 180-210: 34:31; 210-240: 40:49** · **0-30: 6:38; 30-60: 11:22; 60-90: 18:32; 90-120: 17:41; 120-150: 31:09; 150-180: 44:05; 180-210: 40:18; 210-240: 46:47** · **0-30: 6:43; 30-60: 13:08; 60-90: 21:16; 90-120: 20:51; 120-150: 37:51; 150-180: 47:48; 180-210: 42:27; 210-240: 31:37** (0 of 3) | not met on house, 11, 22, 33, 44 (reported) |
| no level over 3x the median payback of its half hour | 0 of 123 · 0 of 124 · 0 of 123 (3 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | 0 of 123 · **1 of 123: ride.deck 1 at 136:14 4.2x** · 0 of 123 (2 of 3) | **1 of 123: ride.deck 1 at 141:42 3.0x** · 0 of 123 · 0 of 123 (2 of 3) | met |
| levels whose worth is the player's own time (friction, the hookup) are not judged by payback; their card shows the seconds a minute they save (bought; chosen and random-fifth buys; saved at purchase) *(reported)* | 41 bought, 34 chosen, 7 random; saving 0.2 s to 4.0 s a minute, median 1.5 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 4.8 s a minute, median 1.2 s · 41 bought, 33 chosen, 8 random; saving 0.3 s to 3.9 s a minute, median 1.1 s (3 of 3) | 41 bought, 30 chosen, 11 random; saving 0.3 s to 4.6 s a minute, median 1.2 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 3.9 s a minute, median 1.4 s · 41 bought, 34 chosen, 7 random; saving 0.3 s to 3.9 s a minute, median 1.4 s (3 of 3) | 41 bought, 29 chosen, 12 random; saving 0.1 s to 3.9 s a minute, median 1.6 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.7 s a minute, median 1.2 s · 41 bought, 28 chosen, 13 random; saving 0.3 s to 4.3 s a minute, median 1.4 s (3 of 3) | 41 bought, 31 chosen, 10 random; saving 0.2 s to 4.0 s a minute, median 1.2 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.1 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.0 s to 4.0 s a minute, median 1.5 s (3 of 3) | 41 bought, 27 chosen, 14 random; saving 0.0 s to 4.7 s a minute, median 1.5 s · 41 bought, 35 chosen, 6 random; saving 0.2 s to 5.1 s a minute, median 1.4 s · 41 bought, 33 chosen, 8 random; saving 0.2 s to 5.0 s a minute, median 1.1 s (3 of 3) | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 12 bought: tweezers.speed 3 at 47:47 (random), paper.premium 1 at 50:14 (random), paper.premium 2 at 59:20 (random), tweezers.speed 4 at 60:33 (random), tweezers.speed 5 at 83:43 (random), tweezers.multi 1 at 93:27 (random), paper.premium 3 at 110:50 (random), tweezers.multi 2 at 110:50 (random), paper.premium 4 at 113:35 (random), tweezers.speed 6 at 133:17 (random), tweezers.multi 3 at 172:39 (random), paper.premium 5 at 172:39 (random) · 11 bought: tweezers.speed 3 at 36:56 (random), tweezers.speed 4 at 68:52 (random), paper.premium 1 at 71:32 (random), paper.premium 2 at 80:28 (random), tweezers.multi 1 at 98:34 (random), paper.premium 3 at 104:09 (random), tweezers.multi 2 at 106:17 (random), paper.premium 4 at 108:11 (random), tweezers.speed 5 at 108:11 (random), paper.premium 5 at 120:09 (random), tweezers.speed 6 at 181:53 (random) · 12 bought: tweezers.speed 3 at 40:55 (random), paper.premium 1 at 44:52 (random), paper.premium 2 at 55:09 (random), paper.premium 3 at 68:43 (random), tweezers.speed 4 at 81:26 (random), tweezers.multi 1 at 81:26 (random), tweezers.speed 5 at 82:03 (random), tweezers.multi 2 at 92:13 (random), paper.premium 4 at 103:51 (random), tweezers.multi 3 at 109:31 (random), paper.premium 5 at 137:04 (random), tweezers.speed 6 at 152:08 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 86:54 (random), tweezers.speed 4 at 86:54 (random), tweezers.speed 5 at 90:29 (random), paper.premium 1 at 91:42 (random), tweezers.multi 1 at 93:36 (random), tweezers.speed 6 at 103:39 (random), tweezers.multi 2 at 114:19 (random), tweezers.multi 3 at 129:04 (random), paper.premium 2 at 143:16 (random), paper.premium 3 at 151:53 (random), paper.premium 4 at 168:03 (random), paper.premium 5 at 171:38 (random) · 12 bought: tweezers.speed 3 at 37:01 (random), paper.premium 1 at 52:42 (random), paper.premium 2 at 63:21 (random), tweezers.speed 4 at 74:11 (random), tweezers.speed 5 at 78:04 (random), tweezers.multi 1 at 79:49 (random), paper.premium 3 at 83:04 (random), tweezers.multi 2 at 91:04 (random), paper.premium 4 at 103:36 (random), paper.premium 5 at 108:31 (random), tweezers.speed 6 at 109:19 (random), tweezers.multi 3 at 146:34 (random) · 12 bought: tweezers.speed 3 at 48:18 (random), paper.premium 1 at 50:05 (random), paper.premium 2 at 74:12 (random), paper.premium 3 at 85:56 (random), tweezers.speed 4 at 85:56 (random), paper.premium 4 at 111:34 (random), tweezers.speed 5 at 111:34 (random), paper.premium 5 at 115:58 (random), tweezers.speed 6 at 122:17 (random), tweezers.multi 1 at 124:22 (random), tweezers.multi 2 at 124:52 (random), tweezers.multi 3 at 139:38 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 39:31 (random), paper.premium 1 at 39:54 (random), paper.premium 2 at 60:07 (random), tweezers.speed 4 at 66:56 (random), tweezers.multi 1 at 73:25 (random), paper.premium 3 at 80:54 (random), tweezers.multi 2 at 93:06 (random), tweezers.speed 5 at 98:15 (random), tweezers.multi 3 at 102:33 (random), paper.premium 4 at 119:18 (random), paper.premium 5 at 119:51 (random), tweezers.speed 6 at 126:36 (random) · 12 bought: tweezers.speed 3 at 48:46 (random), paper.premium 1 at 53:51 (random), paper.premium 2 at 55:59 (random), tweezers.speed 4 at 74:34 (random), paper.premium 3 at 90:26 (random), paper.premium 4 at 90:56 (random), tweezers.speed 5 at 98:40 (random), tweezers.speed 6 at 99:11 (random), tweezers.multi 1 at 101:14 (random), tweezers.multi 2 at 109:37 (random), paper.premium 5 at 119:45 (random), tweezers.multi 3 at 142:54 (random) · 12 bought: tweezers.speed 3 at 38:05 (random), paper.premium 1 at 54:50 (random), paper.premium 2 at 63:15 (random), tweezers.speed 4 at 77:51 (random), paper.premium 3 at 81:48 (random), tweezers.multi 1 at 102:48 (random), tweezers.speed 5 at 116:09 (random), tweezers.multi 2 at 123:16 (random), tweezers.multi 3 at 143:50 (random), tweezers.speed 6 at 145:24 (random), paper.premium 4 at 148:38 (random), paper.premium 5 at 151:31 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 40:18 (random), paper.premium 1 at 43:24 (random), paper.premium 2 at 58:41 (random), tweezers.speed 4 at 62:30 (random), paper.premium 3 at 89:27 (random), tweezers.multi 1 at 93:16 (random), paper.premium 4 at 93:46 (random), tweezers.multi 2 at 104:30 (random), tweezers.speed 5 at 104:30 (random), tweezers.multi 3 at 112:54 (random), tweezers.speed 6 at 112:54 (random), paper.premium 5 at 119:34 (random) · 12 bought: tweezers.speed 3 at 44:47 (random), paper.premium 1 at 45:45 (random), paper.premium 2 at 55:05 (random), tweezers.speed 4 at 89:06 (random), paper.premium 3 at 93:21 (random), paper.premium 4 at 94:21 (random), paper.premium 5 at 96:46 (random), tweezers.multi 1 at 110:39 (random), tweezers.speed 5 at 148:50 (random), tweezers.multi 2 at 152:59 (random), tweezers.speed 6 at 159:11 (random), tweezers.multi 3 at 178:21 (random) · 12 bought: tweezers.speed 3 at 80:12 (random), paper.premium 1 at 81:22 (random), paper.premium 2 at 81:22 (random), tweezers.speed 4 at 83:19 (random), tweezers.multi 1 at 86:16 (random), tweezers.speed 5 at 89:08 (random), paper.premium 3 at 89:41 (random), tweezers.multi 2 at 95:27 (random), tweezers.speed 6 at 111:07 (random), paper.premium 4 at 145:55 (random), paper.premium 5 at 163:51 (random), tweezers.multi 3 at 169:03 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 36:01 (random), paper.premium 1 at 47:26 (random), paper.premium 2 at 60:14 (random), paper.premium 3 at 82:32 (random), tweezers.speed 4 at 83:05 (random), tweezers.speed 5 at 96:13 (random), paper.premium 4 at 96:45 (random), tweezers.multi 1 at 96:45 (random), tweezers.multi 2 at 98:13 (random), tweezers.speed 6 at 100:26 (random), tweezers.multi 3 at 107:09 (random), paper.premium 5 at 108:03 (random) · 12 bought: tweezers.speed 3 at 48:00 (random), paper.premium 1 at 55:04 (random), paper.premium 2 at 81:58 (random), tweezers.speed 4 at 81:58 (random), tweezers.speed 5 at 82:55 (random), tweezers.multi 1 at 91:45 (random), paper.premium 3 at 91:45 (random), paper.premium 4 at 103:33 (random), tweezers.speed 6 at 108:32 (random), paper.premium 5 at 109:35 (random), tweezers.multi 2 at 116:08 (random), tweezers.multi 3 at 120:26 (random) · 12 bought: tweezers.speed 3 at 45:50 (random), tweezers.speed 4 at 78:49 (random), paper.premium 1 at 81:34 (random), paper.premium 2 at 83:37 (random), paper.premium 3 at 83:37 (random), tweezers.speed 5 at 84:58 (random), paper.premium 4 at 98:20 (random), tweezers.speed 6 at 103:41 (random), tweezers.multi 1 at 105:12 (random), tweezers.multi 2 at 106:22 (random), tweezers.multi 3 at 107:28 (random), paper.premium 5 at 111:59 (random) (3 of 3) | met |
| a new tool opens about 1.5 times ahead of the tool in use: its work rate as it opens against the old tool's with the levels owned then (the fan: with the Glazier against the Glazier alone), at least 1.35 | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x (3 of 3) | met |
| never behind it in play: what the new tool takes a second at work in the 5 minutes after the minute it opens in, against the old tool in the 5 before, at least 1 (each at work 30 s or more) | brush 3.21x, scraper 1.83x, vac 1.85x, Glazier 1.88x, fan with the Glazier 1.93x · brush 3.24x, scraper 1.96x, vac 1.98x, Glazier 1.52x, fan with the Glazier 1.98x · brush 3.15x, scraper 2.14x, vac 1.84x, Glazier 1.42x, fan with the Glazier 2.21x (3 of 3) | brush 3.23x, scraper 2.02x, vac 1.54x, Glazier 1.62x, fan with the Glazier 2.43x · brush 3.31x, scraper 2.04x, vac 1.28x, Glazier 1.61x, fan with the Glazier 1.40x · brush 3.17x, scraper 1.58x, vac 1.32x, Glazier 1.36x, fan with the Glazier 2.09x (3 of 3) | brush 3.27x, scraper 1.92x, vac 1.46x, Glazier 1.43x, fan with the Glazier 1.88x · brush 3.14x, scraper 2.07x, vac 1.47x, Glazier 1.60x, fan with the Glazier 1.96x · brush 3.12x, scraper 2.20x, vac 1.77x, Glazier 1.59x, fan with the Glazier 1.79x (3 of 3) | brush 3.19x, scraper 1.95x, vac 1.39x, Glazier 1.60x, fan with the Glazier 2.03x · brush 3.28x, scraper 1.90x, vac 1.51x, Glazier 1.34x, fan with the Glazier 1.72x · brush 3.35x, scraper 2.20x, vac 1.63x, Glazier 1.57x, fan with the Glazier 1.68x (3 of 3) | brush 3.27x, scraper 1.83x, vac 1.46x, Glazier 1.44x, fan with the Glazier 1.73x · brush 3.22x, scraper 1.80x, vac 1.92x, Glazier 1.46x, fan with the Glazier 2.07x · brush 3.11x, scraper 1.78x, vac 1.46x, Glazier 1.42x, fan with the Glazier 2.16x (3 of 3) | met |
| the player's own removal a second of the shift, 5 minutes from two minutes after an opening against the 5 before, at least 1.35 (D36's reading: those minutes hold the shopping, the map and the first trips as well, and chance moves it by a fifth either way) *(reported)* | **brush 3.88x, scraper 1.29x, vac 1.96x, Glazier 1.76x, fan with the Glazier 0.94x** · **brush 3.97x, scraper 1.76x, vac 2.30x, Glazier 1.76x, fan with the Glazier 1.21x** · brush 4.60x, scraper 1.68x, vac 2.08x, Glazier 1.68x, fan with the Glazier 1.74x (1 of 3) | brush 3.93x, scraper 1.77x, vac 1.65x, Glazier 1.48x, fan with the Glazier 1.58x · **brush 4.78x, scraper 1.58x, vac 1.30x, Glazier 2.64x, fan with the Glazier 0.82x** · **brush 3.95x, scraper 1.25x, vac 1.48x, Glazier 1.55x, fan with the Glazier 0.95x** (1 of 3) | brush 3.93x, scraper 1.56x, vac 1.49x, Glazier 1.50x, fan with the Glazier 1.43x · brush 4.36x, scraper 1.98x, vac 1.55x, Glazier 1.51x, fan with the Glazier 1.40x · **brush 3.92x, scraper 1.83x, vac 1.77x, Glazier 1.49x, fan with the Glazier 1.10x** (2 of 3) | **brush 4.11x, scraper 1.82x, vac 1.44x, Glazier 1.33x, fan with the Glazier 1.30x** · **brush 3.91x, scraper 1.76x, vac 1.68x, Glazier 1.69x, fan with the Glazier 1.02x** · **brush 4.41x, scraper 1.76x, vac 1.51x, Glazier 1.96x, fan with the Glazier 1.17x** (0 of 3) | **brush 4.03x, scraper 1.48x, vac 0.91x, Glazier 1.15x, fan with the Glazier 1.00x** · brush 3.95x, scraper 1.47x, vac 2.05x, Glazier 1.71x, fan with the Glazier 1.92x · **brush 3.91x, scraper 1.37x, vac 1.74x, Glazier 2.03x, fan with the Glazier 1.10x** (1 of 3) | not met on house, 11, 33, 44 (reported) |
| removal rate rises from each ten-minute window to the next until Last Call, on this seed alone (shown: the matrix gates the five seeds pooled, D228) *(reported)* | **5 < 21 < 52 < 72 < 129 < 217 < 278 < 380 < 536 < 589 < 746 < 1054 < 1287 < 1302 < 1881 < 1962 < 2489 < 2928 < 2825 < 3474 < 4143 < 3772 < 5028 < 4640 < 6672 /s** · **5 < 21 < 52 < 67 < 140 < 218 < 272 < 385 < 557 < 621 < 752 < 933 < 1234 < 1196 < 1745 < 1962 < 2621 < 2769 < 3092 < 3602 < 3742 < 3966 < 4664 < 5369 < 6064 /s** · **5 < 21 < 50 < 69 < 131 < 192 < 269 < 458 < 510 < 545 < 696 < 904 < 1162 < 1235 < 1705 < 1821 < 2166 < 2955 < 3041 < 2646 < 3949 < 3935 < 4701 < 4861 < 5417 < 7494 /s** (0 of 3) | **5 < 22 < 53 < 70 < 140 < 211 < 327 < 491 < 589 < 554 < 745 < 952 < 1297 < 1581 < 1861 < 1840 < 2468 < 3160 < 3115 < 3173 < 3943 < 4152 < 4806 < 5693 < 6302 /s** · **5 < 23 < 52 < 76 < 129 < 205 < 307 < 438 < 571 < 592 < 773 < 1007 < 1321 < 1277 < 1899 < 1603 < 2420 < 2598 < 2684 < 3345 < 3492 < 3945 < 4487 < 4838 < 5311 < 7169 /s** · **5 < 22 < 52 < 73 < 118 < 207 < 328 < 483 < 489 < 587 < 656 < 876 < 1098 < 1478 < 1990 < 2079 < 2651 < 2926 < 2642 < 3392 < 3440 < 3904 < 4758 < 4705 < 5095 < 7367 /s** (0 of 3) | **5 < 22 < 49 < 68 < 109 < 193 < 259 < 426 < 541 < 553 < 709 < 906 < 1146 < 1306 < 1807 < 2057 < 2484 < 2638 < 2995 < 3449 < 3472 < 3926 < 4437 < 5904 < 4832 < 7266 /s** · **5 < 20 < 47 < 70 < 125 < 197 < 292 < 457 < 561 < 589 < 669 < 959 < 1140 < 1353 < 1834 < 1888 < 2375 < 2972 < 2490 < 3297 < 3624 < 3714 < 4617 < 5083 < 5053 < 6352 /s** · 5 < 22 < 47 < 68 < 127 < 218 < 283 < 382 < 511 < 565 < 696 < 859 < 1286 < 1479 < 1790 < 1938 < 2484 < 2737 < 3024 < 3112 < 3888 < 4125 < 4887 < 5338 < 5492 < 6689 /s (1 of 3) | **5 < 24 < 51 < 69 < 128 < 229 < 321 < 459 < 504 < 601 < 882 < 1178 < 1297 < 1671 < 1778 < 2056 < 2530 < 2985 < 2931 < 3603 < 3329 < 4825 < 4243 < 5546 < 6663 /s** · **5 < 25 < 49 < 72 < 136 < 231 < 307 < 501 < 585 < 613 < 848 < 1082 < 1239 < 1558 < 1694 < 2205 < 2838 < 2739 < 3220 < 3400 < 3790 < 4403 < 5783 < 4704 < 6773 /s** · **5 < 20 < 54 < 69 < 133 < 220 < 309 < 460 < 532 < 584 < 826 < 1084 < 1237 < 1380 < 2118 < 1651 < 2813 < 3013 < 2693 < 3648 < 3678 < 4735 < 4672 < 5304 < 6265 /s** (0 of 3) | **5 < 22 < 48 < 65 < 120 < 199 < 300 < 377 < 539 < 589 < 698 < 896 < 1088 < 1360 < 1717 < 1785 < 2134 < 2422 < 3034 < 3228 < 3852 < 3751 < 4707 < 5769 < 4723 < 7391 /s** · **5 < 22 < 47 < 66 < 117 < 202 < 286 < 367 < 524 < 501 < 706 < 886 < 1076 < 1461 < 1744 < 1785 < 2510 < 2606 < 2857 < 3292 < 3590 < 3592 < 5015 < 5708 < 4918 < 7341 /s** · 5 < 22 < 48 < 70 < 125 < 189 < 326 < 491 < 604 < 679 < 800 < 1082 < 1100 < 1374 < 1892 < 1923 < 2660 < 2811 < 2902 < 3121 < 3802 < 4197 < 4819 < 5438 < 6296 /s (1 of 3) | not met on house, 11, 22, 33, 44 (reported) |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 36 by 260:36, one every 6:38; 40 done · 36 by 261:18, one every 6:37; 40 done · 36 by 264:07, one every 6:44; 40 done (3 of 3) | 36 by 257:49, one every 6:34; 40 done · 36 by 265:30, one every 6:45; 40 done · 36 by 263:30, one every 6:42; 40 done (3 of 3) | 36 by 263:06, one every 6:40; 40 done · 36 by 265:45, one every 6:43; 40 done · 36 by 261:49, one every 6:39; 40 done (3 of 3) | 36 by 258:33, one every 6:33; 40 done · 36 by 257:29, one every 6:29; 40 done · 36 by 258:45, one every 6:33; 40 done (3 of 3) | 36 by 265:04, one every 6:42; 40 done · 36 by 264:47, one every 6:42; 40 done · 36 by 260:02, one every 6:37; 40 done (3 of 3) | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run) | 22 by 260:36, one every 11:51 · 24 by 261:18, one every 10:53 · **22 by 264:07, one every 12:00** (2 of 3) | 25 by 257:49, one every 10:19 · 25 by 265:30, one every 10:37 · 24 by 263:30, one every 10:59 (3 of 3) | 23 by 263:06, one every 11:26 · 24 by 265:45, one every 11:04 · 23 by 261:49, one every 11:23 (3 of 3) | 22 by 258:33, one every 11:45 · 23 by 257:29, one every 11:12 · 22 by 258:45, one every 11:46 (3 of 3) | 24 by 265:04, one every 11:03 · **22 by 264:47, one every 12:02** · 24 by 260:02, one every 10:50 (2 of 3) | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 9:03 · longest gap 8:36 · longest gap 8:53 (3 of 3) | longest gap 7:15 · longest gap 7:56 · longest gap 8:17 (3 of 3) | longest gap 9:04 · longest gap 9:03 · longest gap 8:24 (3 of 3) | longest gap 9:08 · longest gap 10:06 · longest gap 9:29 (3 of 3) | longest gap 11:35 · longest gap 8:31 · longest gap 7:38 (3 of 3) | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 13:10 · longest gap 12:36 · longest gap 11:45 (3 of 3) | longest gap 12:33 · longest gap 12:02 · longest gap 12:17 (3 of 3) | longest gap 12:42 · longest gap 12:24 · longest gap 10:29 (3 of 3) | longest gap 11:27 · longest gap 12:00 · longest gap 11:24 (3 of 3) | longest gap 12:13 · longest gap 10:00 · longest gap 11:54 (3 of 3) | met |
| the reference earns about two thirds to three quarters of a complete run's 228 stars (over the whole run) | 157 by 260:36 (69%); 16 perks taken · 161 by 261:18 (71%); 16 perks taken · 157 by 264:07 (69%); 16 perks taken (3 of 3) | 164 by 257:49 (72%); 16 perks taken · 164 by 265:30 (72%); 16 perks taken · 169 by 263:30 (74%); 17 perks taken (3 of 3) | 160 by 263:06 (70%); 16 perks taken · 162 by 265:45 (71%); 16 perks taken · 160 by 261:49 (70%); 16 perks taken (3 of 3) | 157 by 258:33 (69%); 16 perks taken · 159 by 257:29 (70%); 16 perks taken · 157 by 258:45 (69%); 16 perks taken (3 of 3) | 161 by 265:04 (71%); 16 perks taken · 157 by 264:47 (69%); 16 perks taken · 162 by 260:02 (71%); 16 perks taken (3 of 3) | met |

Why some bands are reported but not gated yet:

- Payback is gated (D93, D107, D108) for every level whose worth is income (rate and value levels, and the unlocks of tools and crew) bought with a payback in view, as the catalog card shows one (D198). Levels bought on the random fifth with no payback in view, which the card does not estimate either, are counted and shown (D136). Levels whose worth is the player's own time (friction, the hookup) are not judged by payback: their card shows the seconds a minute they save, and the band shows how many were bought, how they were chosen and what they saved, for the repricing (D198).
- A new tool about 1.5 times ahead (D212) is gated on the tools' rates, the power budget's own unit: the new tool's work rate as it opens against the tool in use with the levels owned then (the fan, a second source, with the Glazier against the Glazier alone), at least 1.35; and in play it is never behind: what the new tool takes a second at work in its first five minutes against the old tool in the five before, at least 1. The player's own removal a second of the shift in those minutes (D36's reading) is shown, not gated: they also hold the shopping, the map, the reading pause and the first trips, and on the same donut another throw of the reference's coin moves it by a fifth either way.
- The removal rate's rise is gated on the five seeds pooled at each draw (D228, D237, below): ten-minute windows that end before the earliest Last Call, a window that falls in bold; each seed's own windows are shown in the table above and not gated.
- The payback medians' rise is gated on the five seeds pooled at each draw (D216, D237, below); each seed's own reading is shown in the table above and not gated.

## Payback by half hour, every seed and the seeds pooled

The brief's "a median that rises smoothly from a minute or two at the start to no more than about 40 minutes in the last hour", read on the reference's levels whose payback is judged (D198), by half hour of the shift clock. The matrix gates it on the 5 seeds pooled (D216): in each half hour that every seed's run covers in full (D108), the median of all their levels together, none more than a fifth below the highest pooled median before it and none over 44:00 (D207). It is pooled at each of the draws 0, 1, 2 and met when two or three of the draws' pools meet it (D237). Each seed's own medians are shown and not gated: one seed's half hour holds 9 to 17 levels, and its median moves by about a fifth by chance. A cell is the median payback and, in brackets, the levels it holds; bold is more than a fifth (20%) below the highest before it in its column, or over the ceiling. Pooled, draw by draw: draw 0 met, draw 1 met, draw 2 missed: **met**.

Draw 0:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 7:27 (25) | 6:57 (25) | 6:43 (23) | 7:16 (24) | 7:19 (25) | 7:02 (122) |
| 0:30-1:00 | 13:41 (21) | 14:01 (21) | 12:28 (21) | 14:01 (22) | 13:29 (21) | 13:35 (106) |
| 1:00-1:30 | 19:59 (10) | 17:47 (11) | 18:10 (12) | 21:45 (11) | 20:36 (10) | 19:13 (54) |
| 1:30-2:00 | 18:55 (15) | 19:38 (15) | 18:55 (14) | 19:25 (14) | 19:01 (13) | 19:05 (71) |
| 2:00-2:30 | **44:21 (10)** | 37:55 (10) | 36:59 (11) | 37:51 (12) | 43:46 (11) | 38:36 (54) |
| 2:30-3:00 | **33:24 (13)** | **45:20 (12)** | **46:54 (12)** | 42:04 (11) | 40:16 (13) | 43:13 (61) |
| 3:00-3:30 | 43:29 (8) | 38:49 (9) | 40:02 (7) | 35:15 (10) | **34:31 (7)** | 38:49 (41) |
| 3:30-4:00 | 37:22 (14) | 39:59 (15) | **35:55 (14)** | **32:38 (14)** | 40:49 (13) | 37:35 (70) |

Draw 1:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 7:34 (24) | 8:12 (25) | 7:11 (25) | 6:57 (24) | 6:38 (24) | 7:12 (122) |
| 0:30-1:00 | 12:09 (22) | 12:39 (21) | 15:12 (21) | 13:21 (22) | 11:22 (22) | 12:59 (108) |
| 1:00-1:30 | 21:26 (11) | 20:11 (10) | 20:12 (10) | 22:16 (10) | 18:32 (11) | 21:04 (52) |
| 1:30-2:00 | 19:10 (14) | 19:00 (15) | 19:17 (14) | 19:18 (15) | 17:41 (12) | 19:00 (70) |
| 2:00-2:30 | 42:35 (9) | **45:47 (11)** | 38:04 (12) | 38:32 (11) | 31:09 (12) | 38:54 (55) |
| 2:30-3:00 | 36:31 (14) | **49:31 (11)** | 39:44 (12) | 35:22 (12) | **44:05 (11)** | 40:02 (60) |
| 3:00-3:30 | **46:34 (9)** | **39:14 (8)** | 42:55 (7) | 38:48 (11) | 40:18 (9) | 42:46 (44) |
| 3:30-4:00 | 39:24 (14) | 42:28 (11) | **49:08 (12)** | **30:33 (15)** | **46:47 (12)** | 41:35 (64) |

Draw 2:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 6:44 (23) | 7:30 (25) | 7:03 (24) | 8:01 (25) | 6:43 (26) | 7:12 (123) |
| 0:30-1:00 | 13:06 (23) | 14:55 (21) | 13:34 (22) | 13:29 (21) | 13:08 (20) | 13:29 (107) |
| 1:00-1:30 | 21:33 (11) | 23:00 (11) | 19:09 (11) | 20:43 (10) | 21:16 (10) | 21:01 (53) |
| 1:30-2:00 | 20:39 (13) | 20:59 (14) | 19:41 (14) | 19:23 (15) | 20:51 (16) | 20:33 (72) |
| 2:00-2:30 | 34:20 (11) | 37:55 (11) | 32:27 (11) | 37:27 (12) | 37:51 (11) | 35:19 (56) |
| 2:30-3:00 | **46:14 (13)** | 42:55 (12) | **48:49 (12)** | **46:31 (11)** | **47:48 (11)** | **46:14 (59)** |
| 3:00-3:30 | **48:17 (8)** | **46:30 (8)** | **45:51 (7)** | 42:43 (8) | 42:27 (8) | **45:25 (39)** |
| 3:30-4:00 | **46:12 (11)** | 43:53 (11) | 39:12 (13) | 43:28 (15) | **31:37 (15)** | 39:12 (65) |

## Removal rate by ten-minute window, every seed and the seeds pooled

The brief's "averaged over ten-minute windows, the removal rate keeps rising until Last Call begins", read on the reference's runs, in sprinkles removed a second. The matrix gates it on the 5 seeds pooled (D228): in each ten-minute window of the shift clock that ends before Last Call in every seed's run (before the earliest of their Last Calls), the runs' removal together, shown as a run's average; no window below the one before it. It is pooled at each of the draws 0, 1, 2 and met when two or three of the draws' pools meet it (D237). Each seed's own windows, to its own Last Call, are shown and not gated: one run's rate grows about a sixth a window with a spread of about as much, so about one window in nine falls by chance (D227). Bold is below the window before it in its column. Pooled, draw by draw: draw 0 met, draw 1 met, draw 2 missed: **met**.

Draw 0:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 22 | 22 | 24 | 22 | 22 |
| 0:20-0:30 | 52 | 53 | 49 | 51 | 48 | 51 |
| 0:30-0:40 | 72 | 70 | 68 | 69 | 65 | 69 |
| 0:40-0:50 | 129 | 140 | 109 | 128 | 120 | 125 |
| 0:50-1:00 | 217 | 211 | 193 | 229 | 199 | 210 |
| 1:00-1:10 | 278 | 327 | 259 | 321 | 300 | 297 |
| 1:10-1:20 | 380 | 491 | 426 | 459 | 377 | 427 |
| 1:20-1:30 | 536 | 589 | 541 | 504 | 539 | 542 |
| 1:30-1:40 | 589 | **554** | 553 | 601 | 589 | 577 |
| 1:40-1:50 | 746 | 745 | 709 | 882 | 698 | 756 |
| 1:50-2:00 | 1054 | 952 | 906 | 1178 | 896 | 997 |
| 2:00-2:10 | 1287 | 1297 | 1146 | 1297 | 1088 | 1223 |
| 2:10-2:20 | 1302 | 1581 | 1306 | 1671 | 1360 | 1444 |
| 2:20-2:30 | 1881 | 1861 | 1807 | 1778 | 1717 | 1809 |
| 2:30-2:40 | 1962 | **1840** | 2057 | 2056 | 1785 | 1940 |
| 2:40-2:50 | 2489 | 2468 | 2484 | 2530 | 2134 | 2421 |
| 2:50-3:00 | 2928 | 3160 | 2638 | 2985 | 2422 | 2827 |
| 3:00-3:10 | **2825** | **3115** | 2995 | **2931** | 3034 | 2980 |
| 3:10-3:20 | 3474 | 3173 | 3449 | 3603 | 3228 | 3385 |
| 3:20-3:30 | 4143 | 3943 | 3472 | **3329** | 3852 | 3748 |
| 3:30-3:40 | **3772** | 4152 | 3926 | 4825 | **3751** | 4085 |
| 3:40-3:50 | 5028 | 4806 | 4437 | **4243** | 4707 | 4644 |
| 3:50-4:00 | **4640** | 5693 | 5904 | 5546 | 5769 | 5510 |
| 4:00-4:10 | 6672 | 6302 | **4832** | 6663 | **4723** | 5838 |
| 4:10-4:20 | - | - | 7266 | - | 7391 | - |

Draw 1:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 23 | 20 | 25 | 22 | 22 |
| 0:20-0:30 | 52 | 52 | 47 | 49 | 47 | 49 |
| 0:30-0:40 | 67 | 76 | 70 | 72 | 66 | 70 |
| 0:40-0:50 | 140 | 129 | 125 | 136 | 117 | 130 |
| 0:50-1:00 | 218 | 205 | 197 | 231 | 202 | 211 |
| 1:00-1:10 | 272 | 307 | 292 | 307 | 286 | 293 |
| 1:10-1:20 | 385 | 438 | 457 | 501 | 367 | 430 |
| 1:20-1:30 | 557 | 571 | 561 | 585 | 524 | 560 |
| 1:30-1:40 | 621 | 592 | 589 | 613 | **501** | 583 |
| 1:40-1:50 | 752 | 773 | 669 | 848 | 706 | 750 |
| 1:50-2:00 | 933 | 1007 | 959 | 1082 | 886 | 974 |
| 2:00-2:10 | 1234 | 1321 | 1140 | 1239 | 1076 | 1202 |
| 2:10-2:20 | **1196** | **1277** | 1353 | 1558 | 1461 | 1369 |
| 2:20-2:30 | 1745 | 1899 | 1834 | 1694 | 1744 | 1783 |
| 2:30-2:40 | 1962 | **1603** | 1888 | 2205 | 1785 | 1889 |
| 2:40-2:50 | 2621 | 2420 | 2375 | 2838 | 2510 | 2553 |
| 2:50-3:00 | 2769 | 2598 | 2972 | **2739** | 2606 | 2737 |
| 3:00-3:10 | 3092 | 2684 | **2490** | 3220 | 2857 | 2869 |
| 3:10-3:20 | 3602 | 3345 | 3297 | 3400 | 3292 | 3387 |
| 3:20-3:30 | 3742 | 3492 | 3624 | 3790 | 3590 | 3648 |
| 3:30-3:40 | 3966 | 3945 | 3714 | 4403 | 3592 | 3924 |
| 3:40-3:50 | 4664 | 4487 | 4617 | 5783 | 5015 | 4913 |
| 3:50-4:00 | 5369 | 4838 | 5083 | **4704** | 5708 | 5140 |
| 4:00-4:10 | 6064 | 5311 | **5053** | 6773 | **4918** | 5624 |
| 4:10-4:20 | - | 7169 | 6352 | - | 7341 | - |

Draw 2:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 22 | 22 | 20 | 22 | 21 |
| 0:20-0:30 | 50 | 52 | 47 | 54 | 48 | 50 |
| 0:30-0:40 | 69 | 73 | 68 | 69 | 70 | 70 |
| 0:40-0:50 | 131 | 118 | 127 | 133 | 125 | 127 |
| 0:50-1:00 | 192 | 207 | 218 | 220 | 189 | 205 |
| 1:00-1:10 | 269 | 328 | 283 | 309 | 326 | 303 |
| 1:10-1:20 | 458 | 483 | 382 | 460 | 491 | 455 |
| 1:20-1:30 | 510 | 489 | 511 | 532 | 604 | 529 |
| 1:30-1:40 | 545 | 587 | 565 | 584 | 679 | 592 |
| 1:40-1:50 | 696 | 656 | 696 | 826 | 800 | 735 |
| 1:50-2:00 | 904 | 876 | 859 | 1084 | 1082 | 961 |
| 2:00-2:10 | 1162 | 1098 | 1286 | 1237 | 1100 | 1176 |
| 2:10-2:20 | 1235 | 1478 | 1479 | 1380 | 1374 | 1389 |
| 2:20-2:30 | 1705 | 1990 | 1790 | 2118 | 1892 | 1899 |
| 2:30-2:40 | 1821 | 2079 | 1938 | **1651** | 1923 | **1882** |
| 2:40-2:50 | 2166 | 2651 | 2484 | 2813 | 2660 | 2555 |
| 2:50-3:00 | 2955 | 2926 | 2737 | 3013 | 2811 | 2888 |
| 3:00-3:10 | 3041 | **2642** | 3024 | **2693** | 2902 | **2860** |
| 3:10-3:20 | **2646** | 3392 | 3112 | 3648 | 3121 | 3184 |
| 3:20-3:30 | 3949 | 3440 | 3888 | 3678 | 3802 | 3752 |
| 3:30-3:40 | **3935** | 3904 | 4125 | 4735 | 4197 | 4179 |
| 3:40-3:50 | 4701 | 4758 | 4887 | **4672** | 4819 | 4767 |
| 3:50-4:00 | 4861 | **4705** | 5338 | 5304 | 5438 | 5129 |
| 4:00-4:10 | 5417 | 5095 | 5492 | 6265 | 6296 | 5713 |
| 4:10-4:20 | 7494 | 7367 | 6689 | - | - | - |

## All three model players

| Model | Seed | Draw | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 0 | 3:03 | 2:33 | 19:16 | 21:31 | 39:15 | 21 / 50 | 0.149% | 0.947% | 30.4% | 4:19:12 | 4:20:36 | 55.8% |
| steady | house | 1 | 3:17 | 2:41 | 19:19 | 21:38 | 38:26 | 21 / 50 | 0.148% | 0.959% | 29.7% | 4:19:29 | 4:21:18 | 59.7% |
| steady | house | 2 | 2:58 | 2:30 | 18:58 | 21:50 | 38:34 | 20 / 49 | 0.145% | 0.893% | 28.4% | 4:22:51 | 4:24:07 | 57.4% |
| steady | 11 | 0 | 3:03 | 2:33 | 18:54 | 20:59 | 37:57 | 21 / 51 | 0.152% | 0.958% | 31.3% | 4:16:46 | 4:17:49 | 58.0% |
| steady | 11 | 1 | 2:58 | 2:30 | 18:45 | 20:23 | 35:32 | 21 / 50 | 0.154% | 0.937% | 29.2% | 4:24:05 | 4:25:30 | 57.5% |
| steady | 11 | 2 | 3:03 | 2:33 | 18:59 | 20:50 | 38:44 | 20 / 50 | 0.150% | 0.909% | 30.8% | 4:22:10 | 4:23:30 | 55.6% |
| steady | 22 | 0 | 3:03 | 2:33 | 18:55 | 21:26 | 38:07 | 20 / 49 | 0.144% | 0.848% | 29.2% | 4:21:50 | 4:23:06 | 58.2% |
| steady | 22 | 1 | 2:56 | 2:35 | 18:40 | 21:45 | 39:24 | 20 / 50 | 0.137% | 0.885% | 29.7% | 4:24:18 | 4:25:45 | 59.1% |
| steady | 22 | 2 | 3:03 | 2:33 | 19:17 | 21:25 | 40:06 | 20 / 50 | 0.142% | 0.931% | 29.6% | 4:20:18 | 4:21:49 | 61.2% |
| steady | 33 | 0 | 3:17 | 2:42 | 19:13 | 20:23 | 37:31 | 20 / 50 | 0.153% | 0.966% | 32.0% | 4:16:35 | 4:18:33 | 61.8% |
| steady | 33 | 1 | 3:03 | 2:34 | 18:25 | 20:26 | 37:24 | 21 / 50 | 0.151% | 0.989% | 31.9% | 4:16:26 | 4:17:29 | 58.8% |
| steady | 33 | 2 | 2:55 | 2:35 | 19:32 | 20:48 | 38:01 | 20 / 50 | 0.149% | 0.956% | 31.5% | 4:17:11 | 4:18:45 | 59.9% |
| steady | 44 | 0 | 3:03 | 2:33 | 18:59 | 20:58 | 38:08 | 20 / 50 | 0.143% | 0.876% | 27.4% | 4:23:52 | 4:25:04 | 58.7% |
| steady | 44 | 1 | 3:03 | 2:33 | 18:37 | 20:19 | 39:51 | 20 / 50 | 0.142% | 0.877% | 28.5% | 4:23:32 | 4:24:47 | 59.9% |
| steady | 44 | 2 | 3:03 | 2:33 | 18:43 | 20:28 | 38:14 | 20 / 51 | 0.143% | 0.875% | 30.9% | 4:18:51 | 4:20:02 | 55.6% |
| expert | house | one run | 1:58 | 1:41 | 10:58 | 14:52 | 32:19 | 27 / 59 | 0.305% | 2.180% | 65.2% | 3:24:10 | 3:25:29 | 57.5% |
| expert | 11 | one run | 1:58 | 1:41 | 10:48 | 15:26 | 33:46 | 26 / 56 | 0.282% | 2.205% | 66.3% | 3:22:41 | 3:24:06 | 58.2% |
| expert | 22 | one run | 1:58 | 1:42 | 11:00 | 15:34 | 32:59 | 27 / 57 | 0.296% | 2.345% | 63.2% | 3:27:28 | 3:29:05 | 59.4% |
| expert | 33 | one run | 1:58 | 1:42 | 11:06 | 15:27 | 32:28 | 27 / 59 | 0.308% | 2.253% | 60.8% | 3:29:03 | 3:30:27 | 61.4% |
| expert | 44 | one run | 1:58 | 1:42 | 10:58 | 15:45 | 34:06 | 26 / 57 | 0.273% | 2.252% | 63.5% | 3:25:41 | 3:26:54 | 60.9% |
| casual | house | one run | 11:43 | 4:39 | 40:12 | 42:53 | 57:28 | 12 / 34 | 0.032% | 0.248% | 7.0% | 6:13:56 | 6:16:49 | 34.4% |
| casual | 11 | one run | 11:40 | 4:39 | 38:52 | 41:35 | 56:49 | 12 / 34 | 0.032% | 0.260% | 7.5% | 6:15:47 | 6:18:59 | 33.9% |
| casual | 22 | one run | 11:41 | 4:39 | 39:57 | 42:58 | 57:32 | 12 / 34 | 0.032% | 0.246% | 6.8% | 6:15:00 | 6:17:51 | 31.6% |
| casual | 33 | one run | 11:43 | 4:40 | 39:25 | 42:00 | 56:50 | 12 / 36 | 0.037% | 0.262% | 7.0% | 6:20:44 | 6:23:36 | 41.2% |
| casual | 44 | one run | 11:43 | 4:39 | 40:33 | 43:14 | 57:40 | 12 / 34 | 0.031% | 0.242% | 7.1% | 6:15:49 | 6:18:29 | 36.0% |

## Policy matrix

Every player against the reference player on the same seed and draw (a player that flips no coin has one run, set against each of the reference's three): the median of the seeds' runs, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time. The band is judged seed by seed, two of three (D237: the next table).

| Player | Finish | Against the reference's finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Band | Result |
|---|---|---|---|---|---|---|---|---|
| Fast expert | 3:26:54 (3:24:06 to 3:30:27) | 0.79x (0.77x to 0.82x) | 18.11% (17.01% to 19.37%) | 2.38x (2.00x to 2.68x) | 0.76x (0.73x to 0.78x) | 0.74x (0.72x to 0.78x) | finishes in no less than 3:15 and no less than 75% of the reference time | met |
| Casual | 6:18:29 (6:16:49 to 6:23:36) | 1.44x (1.42x to 1.49x) | 2.11% (2.09% to 2.24%) | 0.28x (0.25x to 0.30x) | 1.54x (1.50x to 1.56x) | 1.53x (1.50x to 1.59x) | finishes within 6:30 | met |
| Best payback | 4:24:20 (4:21:19 to 4:27:10) | 1.00x (0.99x to 1.03x) | 7.18% (7.00% to 7.72%) | 0.95x (0.83x to 1.05x) | 1.01x (0.99x to 1.02x) | 1.02x (0.99x to 1.06x) | finishes within twice the reference time | met |
| Cheapest first | 4:40:29 (4:33:58 to 4:44:55) | 1.07x (1.06x to 1.11x) | 5.37% (5.27% to 5.85%) | 0.69x (0.63x to 0.75x) | 1.06x (1.05x to 1.09x) | 1.12x (1.10x to 1.16x) | finishes within twice the reference time | met |
| Random purchases | 4:39:45 (4:36:04 to 4:44:28) | 1.07x (1.04x to 1.10x) | 5.43% (5.02% to 5.82%) | 0.69x (0.64x to 0.76x) | 1.08x (1.03x to 1.15x) | 1.13x (1.09x to 1.15x) | finishes within twice the reference time | met |
| Saver (hoards for the next tool) | 4:23:59 (4:17:58 to 4:31:56) | 1.02x (0.99x to 1.05x) | 7.42% (5.55% to 8.00%) | 0.93x (0.70x to 1.09x) | 1.03x (0.97x to 1.08x) | 1.02x (0.98x to 1.09x) | finishes within twice the reference time | met |
| Far-zone rusher | 4:22:53 (4:13:23 to 4:34:55) | 1.01x (0.97x to 1.04x) | 7.98% (7.19% to 8.33%) | 1.01x (0.85x to 1.12x) | 0.96x (0.94x to 1.00x) | 1.00x (0.96x to 1.05x) | finishes within twice the reference time | met |
| No crew | 7:24:34 (7:09:34 to 8:14:08) | 1.69x (1.64x to 1.90x) | 4.89% (4.13% to 5.65%) | 0.65x (0.53x to 0.73x) | 1.09x (1.04x to 1.14x) | 1.15x (1.11x to 1.22x) | finishes within twice the reference time | met |
| Crew manager (no hand tools after 1:00) | -; 15 cut off at 10:00:00 | - | 2.59% (2.22% to 2.68%) | 0.34x (0.26x to 0.37x) | 1.02x (0.99x to 1.22x) | 1.70x (1.59x to 1.89x) | takes at least twice as long as the reference | met |
| Completionist (every ticket and find) | 4:19:02 (4:14:40 to 4:26:39) | 0.99x (0.97x to 1.03x) | 8.27% (7.60% to 8.92%) | 1.04x (0.95x to 1.20x) | 0.99x (0.96x to 1.02x) | 0.99x (0.95x to 1.02x) | finishes within twice the reference time | met |

Each finishing band seed by seed: the player's finish against the reference's of the same draw, draws 0, 1 and 2 in order (the expert's bell and its ratio, the casual player's bell, the others' ratio); a run that missed is in bold, and the band is met on a seed when two or three of its runs meet it (D237).

| Player | Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | finishes in no less than 3:15 and no less than 75% of the reference time | 3:25:29, 0.79x · 3:25:29, 0.79x · 3:25:29, 0.78x (3 of 3) | 3:24:06, 0.79x · 3:24:06, 0.77x · 3:24:06, 0.77x (3 of 3) | 3:29:05, 0.79x · 3:29:05, 0.79x · 3:29:05, 0.80x (3 of 3) | 3:30:27, 0.81x · 3:30:27, 0.82x · 3:30:27, 0.81x (3 of 3) | 3:26:54, 0.78x · 3:26:54, 0.78x · 3:26:54, 0.80x (3 of 3) | met |
| Casual | finishes within 6:30 | 6:16:49 · 6:16:49 · 6:16:49 (3 of 3) | 6:18:59 · 6:18:59 · 6:18:59 (3 of 3) | 6:17:51 · 6:17:51 · 6:17:51 (3 of 3) | 6:23:36 · 6:23:36 · 6:23:36 (3 of 3) | 6:18:29 · 6:18:29 · 6:18:29 (3 of 3) | met |
| Best payback | finishes within twice the reference time | 1.00x · 1.00x · 0.99x (3 of 3) | 1.03x · 1.00x · 1.00x (3 of 3) | 1.00x · 0.99x · 1.00x (3 of 3) | 1.02x · 1.03x · 1.02x (3 of 3) | 1.01x · 1.01x · 1.03x (3 of 3) | met |
| Cheapest first | finishes within twice the reference time | 1.07x · 1.07x · 1.06x (3 of 3) | 1.11x · 1.07x · 1.08x (3 of 3) | 1.07x · 1.06x · 1.08x (3 of 3) | 1.06x · 1.06x · 1.06x (3 of 3) | 1.06x · 1.06x · 1.08x (3 of 3) | met |
| Random purchases | finishes within twice the reference time | 1.09x · 1.07x · 1.06x (3 of 3) | 1.10x · 1.06x · 1.07x (3 of 3) | 1.06x · 1.05x · 1.05x (3 of 3) | 1.07x · 1.09x · 1.09x (3 of 3) | 1.05x · 1.04x · 1.07x (3 of 3) | met |
| Saver (hoards for the next tool) | finishes within twice the reference time | 1.02x · 0.99x · 1.00x (3 of 3) | 1.05x · 0.99x · 0.99x (3 of 3) | 1.02x · 1.00x · 1.02x (3 of 3) | 1.02x · 1.02x · 1.03x (3 of 3) | 0.99x · 1.01x · 1.02x (3 of 3) | met |
| Far-zone rusher | finishes within twice the reference time | 1.02x · 0.97x · 0.97x (3 of 3) | 1.02x · 1.04x · 1.00x (3 of 3) | 0.99x · 1.02x · 1.00x (3 of 3) | 1.00x · 1.02x · 1.01x (3 of 3) | 1.01x · 1.00x · 1.01x (3 of 3) | met |
| No crew | finishes within twice the reference time | 1.71x · 1.87x · 1.79x (3 of 3) | 1.68x · 1.67x · 1.69x (3 of 3) | 1.79x · 1.68x · 1.64x (3 of 3) | 1.77x · 1.67x · 1.74x (3 of 3) | 1.64x · 1.66x · 1.90x (3 of 3) | met |
| Crew manager (no hand tools after 1:00) | takes at least twice as long as the reference | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | met |
| Completionist (every ticket and find) | finishes within twice the reference time | 1.02x · 0.97x · 0.98x (3 of 3) | 1.00x · 0.98x · 0.98x (3 of 3) | 0.99x · 0.99x · 0.99x (3 of 3) | 1.01x · 1.03x · 0.99x (3 of 3) | 0.97x · 1.00x · 0.99x (3 of 3) | met |

Every catalog level is bought by the best-payback policy before 95% of the donut: **met on every seed**.

No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): **MISSED** (house 3:51, 11 3:32, 22 4:10, 33 3:50, 44 3:46).

## Milestone spacing, every player

Until the countdown: the longest gap between milestones (the brief: at most 15 minutes) and, after the slash, the shortest where a threshold was chosen for the curve (at least 5; the brief's own 1-2-5 rungs and tenths may come faster). Gated for the reference (its table above, two of three: D237), shown for the other players; a player that flips a coin shows its draws 0, 1 and 2 in order; bold is out of the band (D199).

| Player | house | 11 | 22 | 33 | 44 |
|---|---|---|---|---|---|
| Steady active (the reference) (gated) | 13:10 / 6:13 · 12:36 / 6:09 · 11:54 / 6:22 | 12:33 / 6:31 · 12:55 / 6:35 · 12:17 / 6:39 | 13:26 / 6:34 · 12:24 / 6:36 · 11:54 / 6:42 | 11:49 / 6:01 · 12:00 / 6:39 · 12:15 / 6:32 | 12:13 / 6:11 · 12:53 / 6:23 · 11:54 / 6:08 |
| Fast expert | 10:19 / **3:58** | 10:38 / **3:59** | 9:46 / **3:51** | 10:45 / **4:38** | 10:06 / **4:21** |
| Casual | **19:30** / 8:56 | **18:55** / 8:30 | **18:41** / 9:00 | **18:41** / 9:20 | **18:28** / 8:27 |
| Best payback | 11:53 / 6:03 | 11:53 / 6:15 | 13:41 / 6:21 | 12:53 / 6:43 | 13:49 / 5:57 |
| Cheapest first | 14:18 / 6:28 | 14:52 / 6:40 | 14:16 / 6:38 | 13:19 / 6:10 | 14:27 / 6:34 |
| Random purchases | 13:37 / 6:46 · 13:05 / 6:19 · 14:24 / 6:19 | 14:47 / 6:34 · 13:52 / 6:36 · 13:36 / 6:37 | 14:03 / 6:33 · 13:37 / 6:32 · 13:31 / 6:11 | 14:24 / 6:51 · 13:28 / 6:45 · 13:41 / 6:46 | 13:36 / 6:33 · 14:07 / 6:36 · 14:25 / 6:36 |
| Saver (hoards for the next tool) | 12:30 / 6:11 · 12:02 / 6:24 · 13:00 / 6:24 | **19:54** / 6:24 · 12:19 / 5:59 · 12:16 / 6:22 | 13:55 / 6:23 · 12:42 / 6:19 · 12:50 / 6:36 | 11:39 / 6:22 · 11:40 / 6:19 · 13:21 / 6:07 | 12:14 / 6:04 · 12:08 / 6:52 · 11:59 / 6:29 |
| Far-zone rusher | 13:09 / 6:12 · 11:40 / 5:54 · 11:55 / 5:57 | 12:11 / 5:23 · **17:41** / 6:22 · **15:45** / 5:50 | 11:36 / 5:37 · 13:33 / 6:14 · 11:58 / 6:41 | 11:23 / 5:56 · **15:24** / 6:04 · 12:11 / 6:05 | 12:28 / 6:35 · 11:29 / 5:32 · 12:31 / 5:59 |
| No crew | **38:00** / 8:09 · **38:31** / 7:21 · **44:52** / 8:17 | **43:16** / 6:45 · **35:55** / 8:19 · **38:40** / 6:49 | **41:05** / 7:39 · **43:36** / 7:54 · **31:05** / 8:20 | **36:20** / 7:57 · **33:02** / 7:26 · **40:44** / 8:04 | **34:25** / 7:13 · **35:59** / 7:28 · **46:34** / 7:34 |
| Crew manager (no hand tools after 1:00) | **65:58** / 7:08 · **64:13** / 10:36 · **60:02** / 9:59 | **55:39** / 10:56 · **64:01** / 9:39 · **68:41** / 8:11 | **64:43** / 8:34 · **63:25** / 9:45 · **61:04** / 8:48 | **62:19** / 14:24 · **58:34** / 8:42 · **62:08** / 7:08 | **62:19** / 11:21 · **65:47** / 11:05 · **62:32** / 12:05 |
| Completionist (every ticket and find) | 13:02 / 6:47 · 11:32 / 6:16 · 11:37 / 6:40 | 13:00 / 6:07 · 12:35 / 6:41 · 11:50 / 5:46 | 12:35 / 5:59 · 12:17 / 6:25 · 14:19 / 6:38 | 13:18 / 6:05 · 14:15 / 6:07 · 12:20 / 6:45 | 12:33 / 5:59 · 12:40 / 6:18 · 12:03 / 6:26 |

## Perks

Every built perk is taken by at least one player of the matrix: a perk nobody takes is filler. Read on the matrix at each draw, met when two or three of the draws meet it (D237): draw 0 met, draw 1 met, draw 2 met. **Met.**

| Perk | Stars | Taken by (any draw) | Taken at draws |
|---|---|---|---|
| colourChain | 15 | Steady active (the reference), Best payback, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find), Random purchases | 0, 1, 2 |
| earlySweep | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| candyJump | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| nightShift | 12 | Casual, Cheapest first, Random purchases, Completionist (every ticket and find) | 0, 1, 2 |
| sweepSpread | 8 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| wideChute | 5 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| glazeSkate | 12 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| crewReports | 9 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, Crew manager (no hand tools after 1:00), Completionist (every ticket and find) | 0, 1, 2 |
| forkCandy | 8 | Fast expert, Casual, Best payback, Cheapest first, Random purchases, Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| stragglerGlow | 7 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| thirdHand | 14 | Steady active (the reference), Fast expert, Casual, Best payback, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find), Random purchases | 0, 1, 2 |
| ticketRadar | 5 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| swapAnytime | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| chainSweep | 13 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| handChains | 9 | Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find), Steady active (the reference) | 0, 1, 2 |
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
| 11 | 257:49, 265:30, 263:30, 260:37 | 249:40, 250:28, 253:49, 249:13 | 261:52 | 250:48 | -4.2% | 4:00 | 1.77x · 1.59x · 1.66x (3 of 3) |
| 22 | 263:06, 265:45, 261:49, 263:57 | 248:26, 247:54, 255:00, 248:36 | 263:39 | 249:59 | -5.2% | 6:50 | 1.62x · 1.60x · 1.78x (3 of 3) |
| 33 | 258:33, 257:29, 258:45, 263:59 | 249:18, 244:12, 241:32, 248:30 | 259:41 | 245:53 | -5.3% | 8:10 | 1.83x · 1.63x · 1.63x (3 of 3) |
| 44 | 265:04, 264:47, 260:02, 265:27 | 251:58, 247:44, 250:21, 252:50 | 263:50 | 250:43 | -5.0% | 7:11 | 1.67x · 1.58x · 1.73x (3 of 3) |

## Plaques

Every plaque is earned by at least one run of the matrix by the bell, except the 2 that ask for one deliberate act no model player is written to do (theHair, refund; D178). Read on the matrix at each draw, met when two or three of the draws meet it (D237): draw 0 met, draw 1 met, draw 2 met. **Met.** The reference earns 30 · 31 · 30 of 33 on the house seed (draws 0, 1, 2).

| Plaque | Runs that earn it | Players | Earliest | Earned at draws | Reference, house seed (draw 0) |
|---|---|---|---|---|---|
| firstPluck | 125 of 125 | 11 of 11 | 0:01 | 0, 1, 2 | 0:01 |
| firstPour | 125 of 125 | 11 of 11 | 0:09 | 0, 1, 2 | 0:11 |
| firstPurchase | 125 of 125 | 11 of 11 | 0:10 | 0, 1, 2 | 0:12 |
| firstTile | 125 of 125 | 11 of 11 | 1:41 | 0, 1, 2 | 2:33 |
| brush | 125 of 125 | 11 of 11 | 1:58 | 0, 1, 2 | 3:03 |
| scraper | 125 of 125 | 11 of 11 | 32:19 | 0, 1, 2 | 39:15 |
| vac | 110 of 125 | 10 of 11 | 51:16 | 0, 1, 2 | 74:41 |
| ride | 110 of 125 | 10 of 11 | 101:58 | 0, 1, 2 | 138:20 |
| fan | 110 of 125 | 10 of 11 | 181:23 | 0, 1, 2 | 231:44 |
| fork | 125 of 125 | 11 of 11 | 37:27 | 0, 1, 2 | 47:16 |
| firstInlet | 125 of 125 | 11 of 11 | 12:06 | 0, 1, 2 | 18:55 |
| ants | 110 of 125 | 10 of 11 | 14:41 | 0, 1, 2 | 21:06 |
| bots | 110 of 125 | 10 of 11 | 54:58 | 0, 1, 2 | 77:05 |
| posts | 110 of 125 | 10 of 11 | 81:20 | 0, 1, 2 | 104:26 |
| flies | 110 of 125 | 10 of 11 | 145:36 | 0, 1, 2 | 184:55 |
| firstZone | 125 of 125 | 11 of 11 | 19:49 | 0, 1, 2 | 27:58 |
| halfZones | 125 of 125 | 11 of 11 | 85:04 | 0, 1, 2 | 119:07 |
| allZones | 110 of 125 | 10 of 11 | 204:03 | 0, 1, 2 | 260:33 |
| firstFind | 125 of 125 | 11 of 11 | 13:01 | 0, 1, 2 | 19:55 |
| allFinds | 50 of 125 | 9 of 11 | 202:53 | 0, 1, 2 | - |
| theHair | 47 of 125 | 9 of 11 | 171:43 | 0, 1, 2 | - |
| firstOrder | 125 of 125 | 11 of 11 | 3:37 | 0, 1, 2 | 5:32 |
| allOrders | 102 of 125 | 9 of 11 | 244:55 | 0, 1, 2 | 252:27 |
| firstChain | 125 of 125 | 11 of 11 | 24:39 | 0, 1, 2 | 38:52 |
| bigChain | 110 of 125 | 10 of 11 | 61:39 | 0, 1, 2 | 118:58 |
| firstPerk | 125 of 125 | 11 of 11 | 2:41 | 0, 1, 2 | 20:00 |
| refund | 0 of 125 (by choice) | 0 of 11 | - | - | - |
| shoo | 125 of 125 | 11 of 11 | 9:03 | 0, 1, 2 | 14:05 |
| halfway | 110 of 125 | 10 of 11 | 165:18 | 0, 1, 2 | 209:28 |
| catalogOut | 90 of 125 | 8 of 11 | 232:06 | 0, 1, 2 | 245:56 |
| staffParty | 90 of 125 | 8 of 11 | 232:06 | 0, 1, 2 | 245:58 |
| lastCall | 110 of 125 | 10 of 11 | 202:41 | 0, 1, 2 | 259:12 |
| bell | 110 of 125 | 10 of 11 | 204:06 | 0, 1, 2 | 260:36 |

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
| 80 | 2.205% | 344.0 | 127.3 | 7393.75 | $124,175 | 3 | 10300 | 5 | 5 | 7 |
| 85 | 2.669% | 319.1 | 166.6 | 12440.76 | $186,379 | 3 | 10300 | 5 | 5 | 8 |
| 90 | 3.229% | 394.3 | 186.9 | 20198.00 | $287,369 | 3 | 14420 | 5 | 5 | 8 |
| 95 | 3.755% | 365.1 | 186.6 | 17739.95 | $376,069 | 3 | 14420 | 6 | 5 | 8 |
| 100 | 4.353% | 426.2 | 192.7 | 30270.16 | $527,420 | 3 | 14420 | 6 | 5 | 8 |
| 105 | 4.948% | 416.9 | 206.4 | 46129.10 | $758,065 | 3 | 14420 | 6 | 7 | 8 |
| 110 | 5.777% | 583.3 | 277.7 | 36968.83 | $942,909 | 3 | 14420 | 6 | 7 | 8 |
| 115 | 6.748% | 656.9 | 354.3 | 51547.97 | $1,200,649 | 3 | 14420 | 6 | 7 | 8 |
| 120 | 7.790% | 712.5 | 378.0 | 121378.21 | $1,807,540 | 3 | 14420 | 7 | 7 | 8 |
| 125 | 8.943% | 772.4 | 430.4 | 126791.83 | $2,441,500 | 3 | 14420 | 7 | 8 | 8 |
| 130 | 10.249% | 877.9 | 489.6 | 150175.11 | $3,192,375 | 3 | 14420 | 7 | 11 | 8 |
| 135 | 11.432% | 664.2 | 572.0 | 234283.68 | $4,363,793 | 3 | 14852 | 7 | 11 | 8 |
| 140 | 12.736% | 792.6 | 572.7 | 160634.43 | $5,166,966 | 4 | 14852 | 7 | 11 | 8 |
| 145 | 14.446% | 1209.8 | 572.9 | 265411.72 | $6,494,024 | 4 | 14852 | 7 | 11 | 8 |
| 150 | 16.329% | 1426.3 | 541.0 | 283669.87 | $7,912,374 | 4 | 14852 | 7 | 11 | 8 |
| 155 | 18.154% | 1353.2 | 557.9 | 459866.27 | $10,211,705 | 4 | 14852 | 8 | 11 | 8 |
| 160 | 20.075% | 1344.6 | 663.6 | 603087.21 | $13,227,141 | 4 | 14852 | 8 | 11 | 8 |
| 165 | 22.268% | 1542.1 | 749.0 | 864640.25 | $17,550,342 | 4 | 14852 | 8 | 11 | 8 |
| 170 | 24.829% | 1814.6 | 867.2 | 915995.86 | $22,130,322 | 4 | 14852 | 8 | 11 | 8 |
| 175 | 27.439% | 1732.5 | 992.1 | 1564922.87 | $29,954,936 | 4 | 14852 | 9 | 11 | 8 |
| 180 | 30.421% | 2053.7 | 1070.0 | 1924395.29 | $39,576,912 | 4 | 14852 | 9 | 11 | 8 |
| 185 | 33.244% | 1831.1 | 1119.7 | 2279677.56 | $50,975,300 | 4 | 14852 | 9 | 11 | 8 |
| 190 | 35.817% | 1564.7 | 1125.0 | 1737341.96 | $59,662,010 | 4 | 14852 | 9 | 12 | 8 |
| 195 | 39.052% | 2222.0 | 1154.0 | 3095964.33 | $75,141,832 | 4 | 14852 | 10 | 12 | 8 |
| 200 | 42.452% | 2388.3 | 1165.8 | 3528056.36 | $92,782,113 | 4 | 14852 | 10 | 12 | 8 |
| 205 | 46.317% | 2641.4 | 1400.8 | 3770339.32 | $111,633,810 | 4 | 14852 | 10 | 14 | 8 |
| 210 | 50.363% | 2677.1 | 1555.5 | 3316452.71 | $128,216,073 | 4 | 14852 | 10 | 14 | 8 |
| 215 | 53.581% | 1895.6 | 1465.4 | 4668054.48 | $151,556,346 | 4 | 14852 | 10 | 14 | 8 |
| 220 | 57.568% | 2625.4 | 1540.8 | 9361713.82 | $198,364,915 | 4 | 14852 | 10 | 14 | 8 |
| 225 | 62.046% | 3153.2 | 1529.6 | 8337744.51 | $240,053,638 | 4 | 14852 | 10 | 14 | 8 |
| 230 | 67.170% | 3845.7 | 1512.6 | 11369998.47 | $296,903,630 | 4 | 14852 | 10 | 14 | 8 |
| 235 | 71.619% | 3230.4 | 1424.4 | 22667278.90 | $410,240,024 | 3 | 14852 | 10 | 14 | 8 |
| 240 | 76.031% | 2832.7 | 1785.6 | 26455280.80 | $542,516,428 | 4 | 14852 | 10 | 16 | 8 |
| 245 | 81.754% | 4273.6 | 1714.7 | 43358861.37 | $759,310,735 | 4 | 14852 | 10 | 16 | 8 |
| 250 | 88.773% | 5561.3 | 1781.4 | 61472499.16 | $1,066,673,231 | 4 | 14852 | 10 | 16 | 8 |
| 255 | 95.681% | 5420.0 | 1800.5 | 69276073.61 | $1,413,053,599 | 4 | 14852 | 10 | 16 | 8 |
| 260 | 99.875% | 2574.5 | 1817.1 | 47654830.42 | $1,651,327,751 | 3 | 14852 | 10 | 16 | 8 |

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
- 90:57 zone 6 certified
- 94:42 system: zipline
- 104:26 crew: suction posts
- 115:59 zone 7 certified
- 120:52 system: route planner
- 129:14 milestone: 10% of the donut
- 138:20 tool: the Glazier
- 149:09 system: the fork's needle
- 152:09 zone 8 certified
- 159:55 milestone: 20% of the donut
- 171:29 zone 9 certified
- 175:54 system: the fork's readout
- 179:07 milestone: 30% of the donut
- 184:55 crew: trained flies
- 192:06 zone 10 certified
- 196:21 milestone: 40% of the donut
- 208:59 system: the swarm flag
- 209:28 milestone: 50% of the donut
- 222:38 milestone: 60% of the donut
- 231:44 tool: fan remote
- 233:29 milestone: 70% of the donut
- 243:45 milestone: 80% of the donut
- 245:56 system: the catalog bought out opens the Staff Party Fund
- 250:44 milestone: 90% of the donut
- 255:57 milestone: the countdown begins
- 259:12 system: Last Call
- 260:36 the last sprinkle and the bell

Gaps: median 4:54, longest 13:10. A zone counts when its certificate opens it; a zone finished is a closed loop, counted in the loop bands, not something new (D199).

## Planned beats

Something new for the reference player, with its target time (src/content/beats.ts: 47 beats; planned gaps 5:00 median, 14:00 at most). Times are h:mm:ss. The last column is what the house run above (draw 0) measured; a dash means the system is not built yet or lies past the horizon.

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
| 1:34:00 | system.zipline | system | 1:34:42 |
| 1:39:00 | zone.6 | zone | 1:30:57 |
| 1:47:00 | crew.posts | crew | 1:44:26 |
| 1:56:00 | zone.7 | zone | 1:55:59 |
| 2:06:00 | tool.ride | tool | 2:18:20 |
| 2:20:00 | system.planner | system | 2:00:52 |
| 2:20:18 | milestone.10 | milestone | 2:09:14 |
| 2:27:00 | system.needle | system | 2:29:09 |
| 2:32:00 | zone.8 | zone | 2:32:09 |
| 2:46:00 | zone.9 | zone | 2:51:29 |
| 2:50:42 | milestone.20 | milestone | 2:39:55 |
| 2:54:00 | system.readout | system | 2:55:54 |
| 3:00:00 | crew.flies | crew | 3:04:55 |
| 3:09:00 | zone.10 | zone | 3:12:06 |
| 3:11:54 | milestone.30 | milestone | 2:59:07 |
| 3:24:00 | system.flag | system | 3:28:59 |
| 3:29:24 | milestone.40 | milestone | 3:16:21 |
| 3:40:00 | tool.fan | tool | 3:51:44 |
| 3:43:00 | milestone.50 | milestone | 3:29:28 |
| 3:54:12 | milestone.60 | milestone | 3:42:38 |
| 4:04:18 | milestone.70 | milestone | 3:53:29 |
| 4:13:54 | milestone.80 | milestone | 4:03:45 |
| 4:18:18 | system.staffParty | system | 4:05:56 |
| 4:22:24 | milestone.90 | milestone | 4:10:44 |
| 4:27:42 | milestone.countdown | milestone | 4:15:57 |
| 4:29:36 | system.lastCall | system | 4:19:12 |
| 4:30:00 | ending | ending | 4:20:36 |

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
| 80:44 | crew.antRate | rate | 6 | $10,000 | 24:16 | best |
| 81:15 | crew.antRange | convenience | 3 | $9,900 | 24:41 | best |
| 81:45 | tweezers.snap | convenience | 4 | $11,000 | no gain measured | random |
| 82:32 | paper.tileBonus | value | 5 | $10,000 | 24:04 | best |
| 83:43 | tweezers.speed | rate | 5 | $8,000 | no gain measured | random |
| 84:27 | crew.colonies | rate | 7 | $13,000 | 35:58 | best |
| 85:45 | carry.hookupRange | convenience | 2 | $13,000 | 97:19 | best |
| 87:04 | carry.hopper | friction | 5 | $13,000 | saves 1.5 s a minute | best |
| 87:48 | vac.suction | rate | 1 | $15,000 | 21:37 | best |
| 88:36 | legs.skates | friction | 4 | $13,000 | saves 0.3 s a minute | best |
| 90:57 | paper.cert | cert | 5 | $68,000 | gate | gate |
| 91:46 | vac.cone | convenience | 1 | $15,000 | 30:48 | random |
| 92:37 | vac.range | convenience | 1 | $15,000 | 24:20 | best |
| 93:27 | tweezers.multi | rate | 1 | $3,600 | no gain measured | random |
| 93:57 | vac.range | convenience | 2 | $20,000 | 30:12 | best |
| 94:42 | legs.zipline | convenience | 1 | $16,000 | 39:50 | best |
| 95:45 | vac.cone | convenience | 2 | $20,000 | 32:59 | best |
| 96:20 | crew.antRange | convenience | 4 | $25,000 | 22:25 | best |
| 97:14 | fork.range | convenience | 2 | $25,000 | 102:50 | best |
| 97:44 | vac.suction | rate | 2 | $26,000 | 13:03 | best |
| 98:40 | crew.fleet | rate | 1 | $26,000 | 45:14 | best |
| 99:54 | paper.raise | value | 7 | $30,000 | 10:18 | best |
| 101:05 | paper.zoneBonus | value | 3 | $30,000 | 23:09 | best |
| 101:57 | paper.tips | value | 2 | $30,000 | 17:26 | best |
| 101:57 | vac.suction | rate | 3 | $34,000 | 18:55 | best |
| 102:30 | vac.suction | rate | 4 | $40,000 | 21:15 | best |
| 103:15 | legs.permits | convenience | 6 | $20,000 | 106:40 | best |
| 104:26 | crew.posts | unlock | 1 | $70,000 | 40:51 | gate |
| 105:35 | crew.fleet | rate | 2 | $30,000 | 16:31 | best |
| 106:29 | vac.range | convenience | 3 | $30,000 | 29:07 | best |
| 107:15 | vac.range | convenience | 4 | $30,000 | 31:32 | random |
| 108:04 | vac.cone | convenience | 3 | $30,000 | 37:21 | best |
| 108:47 | carry.hookupRange | convenience | 3 | $30,000 | 75:16 | best |
| 109:52 | crew.botSpeed | rate | 1 | $40,000 | 19:31 | best |
| 110:50 | crew.botWidth | rate | 1 | $40,000 | 17:48 | best |
| 110:50 | paper.premium | value | 3 | $5,000 | no gain measured | random |
| 110:50 | tweezers.multi | rate | 2 | $15,000 | no gain measured | random |
| 111:59 | vac.suction | rate | 5 | $40,000 | 22:59 | best |
| 112:52 | vac.suction | rate | 6 | $40,000 | 18:02 | best |
| 113:35 | paper.premium | value | 4 | $20,000 | no gain measured | random |
| 114:05 | vac.cone | convenience | 4 | $40,000 | 35:32 | best |
| 114:43 | vac.range | convenience | 5 | $50,000 | 29:25 | random |
| 115:59 | paper.cert | cert | 6 | $205,000 | gate | gate |
| 117:22 | crew.fleet | rate | 3 | $80,000 | 32:10 | best |
| 118:30 | crew.postRadius | convenience | 1 | $100,000 | 32:56 | best |
| 119:08 | paper.raise | value | 8 | $150,000 | 14:06 | best |
| 119:58 | legs.permits | convenience | 7 | $80,000 | 155:01 | best |
| 120:52 | crew.planner | convenience | 1 | $80,000 | 13:20 | best |
| 121:53 | crew.postCount | rate | 1 | $100,000 | 24:43 | best |
| 122:49 | carry.hookupRange | convenience | 4 | $120,000 | 89:59 | best |
| 124:50 | crew.antRange | convenience | 5 | $300,000 | 52:06 | random |
| 127:07 | crew.postCount | rate | 2 | $400,000 | 41:57 | best |
| 130:10 | crew.botWidth | rate | 2 | $400,000 | 46:45 | best |
| 132:31 | paper.tips | value | 3 | $400,000 | 55:55 | best |
| 133:17 | crew.fleet | rate | 4 | $500,000 | 36:06 | best |
| 133:17 | tweezers.speed | rate | 6 | $25,000 | no gain measured | random |
| 137:05 | crew.postRadius | convenience | 2 | $500,000 | 79:29 | best |
| 138:20 | ride.unlock | unlock | 1 | $300,000 | 13:45 | gate |
| 140:51 | ride.deck | rate | 1 | $400,000 | 77:31 | best |
| 142:28 | ride.speed | rate | 1 | $400,000 | 54:37 | best |
| 144:04 | ride.deck | rate | 2 | $500,000 | 53:41 | best |
| 145:35 | carry.rideHopper | friction | 1 | $400,000 | saves 0.8 s a minute | best |
| 146:52 | carry.rideHopper | friction | 2 | $400,000 | saves 0.2 s a minute | random |
| 148:27 | ride.speed | rate | 2 | $500,000 | 38:11 | best |
| 149:09 | fork.needle | convenience | 1 | $2,500 | 0:32 | best |
| 152:09 | paper.cert | cert | 7 | $1,280,000 | gate | gate |
| 153:18 | paper.seniority | value | 1 | $600,000 | 8:55 | best |
| 154:37 | paper.raise | value | 9 | $600,000 | 13:54 | best |
| 155:38 | crew.botSpeed | rate | 2 | $600,000 | 33:24 | best |
| 156:47 | crew.postPull | rate | 1 | $600,000 | 31:34 | best |
| 158:18 | paper.seniority | value | 2 | $750,000 | 10:36 | best |
| 159:37 | crew.postPull | rate | 2 | $1,000,000 | 47:54 | best |
| 160:45 | ride.deck | rate | 3 | $1,200,000 | 56:27 | random |
| 162:35 | crew.postRadius | convenience | 3 | $1,200,000 | 37:20 | best |
| 164:21 | ride.speed | rate | 3 | $1,800,000 | 52:19 | best |
| 166:08 | crew.botSpeed | rate | 3 | $1,500,000 | 59:18 | best |
| 167:28 | crew.postPull | rate | 3 | $1,600,000 | 65:58 | best |
| 171:29 | paper.cert | cert | 8 | $3,500,000 | gate | gate |
| 172:39 | tweezers.multi | rate | 3 | $30,000 | no gain measured | random |
| 172:39 | paper.premium | value | 5 | $30,000 | no gain measured | random |
| 172:39 | paper.seniority | value | 3 | $3,000,000 | 23:24 | best |
| 174:12 | carry.rideHopper | friction | 3 | $2,000,000 | saves 1.4 s a minute | best |
| 175:54 | fork.readout | convenience | 1 | $150,000 | 5:22 | random |
| 176:24 | crew.botWidth | rate | 3 | $2,800,000 | 60:19 | best |
| 178:13 | paper.raise | value | 10 | $3,500,000 | 18:03 | best |
| 179:23 | fork.range | convenience | 3 | $3,500,000 | 178:01 | best |
| 181:51 | crew.postRadius | convenience | 4 | $4,000,000 | 50:05 | best |
| 184:55 | crew.flies | unlock | 1 | $6,000,000 | 17:56 | gate |
| 185:47 | carry.rideHopper | friction | 4 | $4,000,000 | saves 1.0 s a minute | best |
| 189:42 | legs.permits | convenience | 8 | $3,500,000 | 285:00 | best |
| 192:06 | paper.cert | cert | 9 | $12,000,000 | gate | gate |
| 195:19 | paper.seniority | value | 4 | $7,500,000 | 23:09 | best |
| 198:20 | paper.raise | value | 11 | $8,000,000 | 36:13 | best |
| 199:34 | crew.swarm | rate | 1 | $8,000,000 | 63:52 | random |
| 201:39 | crew.postCount | rate | 3 | $8,000,000 | 42:31 | best |
| 204:10 | crew.postPull | rate | 4 | $10,000,000 | 63:22 | random |
| 206:42 | crew.swarm | rate | 2 | $8,000,000 | 79:07 | best |
| 208:59 | crew.flag | unlock | 1 | $8,000,000 | 44:27 | gate |
| 212:05 | paper.seniority | value | 5 | $12,000,000 | 29:14 | best |
| 213:53 | crew.fleet | rate | 5 | $10,000,000 | 35:10 | best |
| 215:06 | crew.swarm | rate | 3 | $10,000,000 | 57:34 | best |
| 216:22 | crew.swarm | rate | 4 | $10,000,000 | 53:40 | best |
| 217:28 | carry.rideHopper | friction | 5 | $10,000,000 | saves 1.5 s a minute | random |
| 218:42 | crew.swarm | rate | 5 | $10,000,000 | 37:16 | best |
| 219:46 | carry.hookupRange | convenience | 5 | $10,000,000 | 82:25 | best |
| 221:59 | crew.swarm | rate | 6 | $15,000,000 | 68:31 | best |
| 223:18 | carry.rideHopper | friction | 6 | $15,000,000 | saves 1.9 s a minute | best |
| 226:05 | paper.seniority | value | 6 | $20,000,000 | 19:21 | best |
| 228:14 | paper.tips | value | 4 | $30,000,000 | 60:23 | random |
| 231:44 | fan.unlock | unlock | 1 | $35,000,000 | 9:58 | gate |
| 233:07 | crew.postRadius | convenience | 5 | $30,000,000 | 36:15 | best |
| 234:29 | paper.seniority | value | 7 | $35,000,000 | 12:04 | best |
| 234:59 | crew.postCount | rate | 4 | $30,000,000 | 43:56 | best |
| 236:25 | paper.raise | value | 12 | $35,000,000 | 30:17 | best |
| 238:05 | fan.length | rate | 1 | $35,000,000 | 43:29 | best |
| 239:03 | fan.cooldown | rate | 1 | $35,000,000 | 37:27 | best |
| 240:25 | fan.cooldown | rate | 2 | $35,000,000 | 26:55 | best |
| 241:28 | fan.width | rate | 1 | $35,000,000 | 26:58 | random |
| 242:09 | fan.length | rate | 2 | $35,000,000 | 25:57 | best |
| 242:49 | fan.width | rate | 2 | $35,000,000 | 23:13 | best |
| 243:55 | paper.raise | value | 13 | $50,000,000 | 24:32 | best |
| 244:52 | paper.seniority | value | 8 | $55,000,000 | 15:59 | random |
| 245:56 | paper.seniority | value | 9 | $65,000,000 | 16:01 | best |

Median gap between purchases: 33 s in the first 30 minutes, 60 s after. Median payback of the levels whose worth is income: 18:21.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house first.pluck | 1.3 s | 1.3 s · 1.3 s · 1.3 s (3 of 3) |
| steady house first.sale | 11.1 s | 11.1 s · 11.1 s · 11.1 s (3 of 3) |
| steady house first.purchase | 12.1 s | 12.1 s · 12.1 s · 12.1 s (3 of 3) |
| steady house first.brush | 3:44 | 3:03 · 3:17 · 2:58 (3 of 3) |
| steady house first.tile | 2:51 | 2:33 · 2:41 · 2:30 (3 of 3) |
| steady house buys.10 | 20 | 21 · 21 · 20 (3 of 3) |
| steady house buys.30 | 50 | 50 · 50 · 49 (3 of 3) |
| steady house first.inlet | 19:34 | 18:55 · 19:11 · 13:59 (3 of 3) |
| steady house first.cert2 | 19:01 | 19:16 · 19:19 · 18:58 (3 of 3) |
| steady house first.crew | 22:00 | 21:31 · 21:38 · 21:50 (3 of 3) |
| steady house share.0:30 | 0.144% | 0.149% · 0.148% · 0.145% (3 of 3) |
| steady house share.1:00 | 0.871% | 0.947% · 0.959% · 0.893% (3 of 3) |
| steady house share.2:00 | 6.509% | 7.790% · 7.682% · 7.353% (3 of 3) |
| steady house share.3:00 | 27.488% | 30.421% · 29.697% · 28.446% (3 of 3) |
| steady house share.4:00 | 71.700% | 76.031% · 76.364% · 72.627% (3 of 3) |
| steady house finish | 4:25:09 | 4:20:36 · 4:21:18 · 4:24:07 (3 of 3) |
| steady house player.share | 55.8% (from 28 min) | 55.8% (from 23 min) · 59.7% (from 111 min) · 57.4% (from 112 min) (3 of 3) |
| steady house cadence.0-30 | 34 s | 33 s · 32 s · 32 s (3 of 3) |
| steady house cadence.30-180 | 56 s | 54 s · 51 s · 52 s (3 of 3) |
| steady house cadence.180+ | 102 s | 83 s · 95 s · 108 s (3 of 3) |
| steady house cadence.max | 4:03 | **4:01** · **4:12** · **4:14** (0 of 3) |
| steady house catalog.last | 232 of 232 levels; the last at 4:10:58, 83.555% | 231 of 231 levels; the last at 4:05:56, 83.159% · 231 of 231 levels; the last at 4:07:14, 83.994% · 231 of 231 levels; the last at 4:10:29, 83.521% (3 of 3) |
| steady house novelty.median | 5:14 | 4:54 · 4:34 · 4:44 (3 of 3) |
| steady house novelty.max | 20:18 | 13:10 · 12:36 · **15:00** (2 of 3) |
| steady house milestone.gap | longest 13:54 (15% to 20%, 2:30:52 to 2:44:46); shortest 2:30 (1,000 to 2,000, 0:06:05 to 0:08:35) | longest 13:10 (50% to 60%, 3:29:28 to 3:42:38); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 12:36 (50% to 60%, 3:30:24 to 3:42:59); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 11:54 (60% to 70%, 3:45:56 to 3:57:50); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) |
| steady house milestone.floor | shortest 6:37 (1,250,000 to 1,500,000, 1:40:35 to 1:47:12) | shortest 6:13 (45% to 50%, 3:23:15 to 3:29:28) · shortest 6:09 (1,250,000 to 1,500,000, 1:36:10 to 1:42:18) · shortest 6:22 (40% to 45%, 3:20:52 to 3:27:14) (3 of 3) |
| steady house payback.min | 37.4 s | 77.9 s · 77.9 s · 77.9 s (3 of 3) |
| steady house payback.start | 102.9 s | 97.4 s · 97.4 s · 97.4 s (3 of 3) |
| steady house payback.rise.seed | 0-30: 6:25; 30-60: 16:01; 60-90: 20:29; 90-120: 19:18; 120-150: 26:17; 150-180: 32:48; 180-210: 30:51; 210-240: 36:15 | **0-30: 7:27; 30-60: 13:41; 60-90: 19:59; 90-120: 18:55; 120-150: 44:21; 150-180: 33:24; 180-210: 43:29; 210-240: 37:22** · **0-30: 7:34; 30-60: 12:09; 60-90: 21:26; 90-120: 19:10; 120-150: 42:35; 150-180: 36:31; 180-210: 46:34; 210-240: 39:24** · **0-30: 6:44; 30-60: 13:06; 60-90: 21:33; 90-120: 20:39; 120-150: 34:20; 150-180: 46:14; 180-210: 48:17; 210-240: 46:12** (0 of 3) |
| steady house payback.outliers | 3 of 126: tweezers.speed 3 at 49:21 10.2x, paper.premium 1 at 49:51 13.2x, crew.botSpeed 4 at 191:26 5.4x | 0 of 123 · 0 of 124 · 0 of 123 (3 of 3) |
| steady house payback.time | 41 bought, 26 chosen, 15 random; saving 0.4 s to 4.4 s a minute, median 1.2 s | 41 bought, 34 chosen, 7 random; saving 0.2 s to 4.0 s a minute, median 1.5 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 4.8 s a minute, median 1.2 s · 41 bought, 33 chosen, 8 random; saving 0.3 s to 3.9 s a minute, median 1.1 s (3 of 3) |
| steady house payback.unseen | 10 bought: paper.premium 2 at 55:09 (random), tweezers.speed 4 at 64:03 (random), tweezers.multi 1 at 72:08 (random), paper.premium 3 at 74:58 (random), tweezers.multi 2 at 89:42 (random), paper.premium 4 at 123:29 (random), tweezers.speed 5 at 134:24 (random), tweezers.multi 3 at 147:23 (random), tweezers.speed 6 at 161:14 (random), paper.premium 5 at 172:21 (random) | 12 bought: tweezers.speed 3 at 47:47 (random), paper.premium 1 at 50:14 (random), paper.premium 2 at 59:20 (random), tweezers.speed 4 at 60:33 (random), tweezers.speed 5 at 83:43 (random), tweezers.multi 1 at 93:27 (random), paper.premium 3 at 110:50 (random), tweezers.multi 2 at 110:50 (random), paper.premium 4 at 113:35 (random), tweezers.speed 6 at 133:17 (random), tweezers.multi 3 at 172:39 (random), paper.premium 5 at 172:39 (random) · 11 bought: tweezers.speed 3 at 36:56 (random), tweezers.speed 4 at 68:52 (random), paper.premium 1 at 71:32 (random), paper.premium 2 at 80:28 (random), tweezers.multi 1 at 98:34 (random), paper.premium 3 at 104:09 (random), tweezers.multi 2 at 106:17 (random), paper.premium 4 at 108:11 (random), tweezers.speed 5 at 108:11 (random), paper.premium 5 at 120:09 (random), tweezers.speed 6 at 181:53 (random) · 12 bought: tweezers.speed 3 at 40:55 (random), paper.premium 1 at 44:52 (random), paper.premium 2 at 55:09 (random), paper.premium 3 at 68:43 (random), tweezers.speed 4 at 81:26 (random), tweezers.multi 1 at 81:26 (random), tweezers.speed 5 at 82:03 (random), tweezers.multi 2 at 92:13 (random), paper.premium 4 at 103:51 (random), tweezers.multi 3 at 109:31 (random), paper.premium 5 at 137:04 (random), tweezers.speed 6 at 152:08 (random) (3 of 3) |
| steady house tool.ahead | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) |
| steady house tool.ahead.play | brush 3.06x, scraper 2.38x, vac 1.63x, Glazier 1.49x, fan with the Glazier 1.51x | brush 3.21x, scraper 1.83x, vac 1.85x, Glazier 1.88x, fan with the Glazier 1.93x · brush 3.24x, scraper 1.96x, vac 1.98x, Glazier 1.52x, fan with the Glazier 1.98x · brush 3.15x, scraper 2.14x, vac 1.84x, Glazier 1.42x, fan with the Glazier 2.21x (3 of 3) |
| steady house tool.ahead.shift | brush 4.37x, scraper 1.86x, vac 1.72x, Glazier 1.32x, fan with the Glazier 1.07x | **brush 3.88x, scraper 1.29x, vac 1.96x, Glazier 1.76x, fan with the Glazier 0.94x** · **brush 3.97x, scraper 1.76x, vac 2.30x, Glazier 1.76x, fan with the Glazier 1.21x** · brush 4.60x, scraper 1.68x, vac 2.08x, Glazier 1.68x, fan with the Glazier 1.74x (1 of 3) |
| steady house removal.rising.seed | 5 < 20 < 51 < 70 < 122 < 188 < 266 < 324 < 454 < 549 < 645 < 714 < 1099 < 1408 < 1738 < **1737** < 2277 < 2724 < 3141 < **2976** < 3438 < 3703 < 4656 < 5235 < 5646 < 7059 /s | **5 < 21 < 52 < 72 < 129 < 217 < 278 < 380 < 536 < 589 < 746 < 1054 < 1287 < 1302 < 1881 < 1962 < 2489 < 2928 < 2825 < 3474 < 4143 < 3772 < 5028 < 4640 < 6672 /s** · **5 < 21 < 52 < 67 < 140 < 218 < 272 < 385 < 557 < 621 < 752 < 933 < 1234 < 1196 < 1745 < 1962 < 2621 < 2769 < 3092 < 3602 < 3742 < 3966 < 4664 < 5369 < 6064 /s** · **5 < 21 < 50 < 69 < 131 < 192 < 269 < 458 < 510 < 545 < 696 < 904 < 1162 < 1235 < 1705 < 1821 < 2166 < 2955 < 3041 < 2646 < 3949 < 3935 < 4701 < 4861 < 5417 < 7494 /s** (0 of 3) |
| steady house tickets.pace | 36 by 265:09, one every 6:46; 40 done | 36 by 260:36, one every 6:38; 40 done · 36 by 261:18, one every 6:37; 40 done · 36 by 264:07, one every 6:44; 40 done (3 of 3) |
| steady house finds.pace | 23 by 265:09, one every 11:32 | 22 by 260:36, one every 11:51 · 24 by 261:18, one every 10:53 · **22 by 264:07, one every 12:00** (2 of 3) |
| steady house loops.15 | longest gap 7:30 | longest gap 9:03 · longest gap 8:36 · longest gap 8:53 (3 of 3) |
| steady house loops.45 | longest gap 11:20 | longest gap 13:10 · longest gap 12:36 · longest gap 11:45 (3 of 3) |
| steady house stars.share | 167 by 265:09 (73%); 17 perks taken | 157 by 260:36 (69%); 16 perks taken · 161 by 261:18 (71%); 16 perks taken · 157 by 264:07 (69%); 16 perks taken (3 of 3) |
| steady 11 first.pluck | 1.3 s | 1.3 s · 1.3 s · 1.3 s (3 of 3) |
| steady 11 first.sale | 11.1 s | 11.1 s · 11.1 s · 11.1 s (3 of 3) |
| steady 11 first.purchase | 12.1 s | 12.1 s · 12.1 s · 12.1 s (3 of 3) |
| steady 11 first.brush | 3:15 | 3:03 · 2:58 · 3:03 (3 of 3) |
| steady 11 first.tile | 2:39 | 2:33 · 2:30 · 2:33 (3 of 3) |
| steady 11 buys.10 | 20 | 21 · 21 · 20 (3 of 3) |
| steady 11 buys.30 | 49 | 51 · 50 · 50 (3 of 3) |
| steady 11 first.inlet | 19:12 | 18:45 · 18:34 · 18:48 (3 of 3) |
| steady 11 first.cert2 | 19:31 | 18:54 · 18:45 · 18:59 (3 of 3) |
| steady 11 first.crew | 20:52 | 20:59 · 20:23 · 20:50 (3 of 3) |
| steady 11 share.0:30 | 0.150% | 0.152% · 0.154% · 0.150% (3 of 3) |
| steady 11 share.1:00 | 0.897% | 0.958% · 0.937% · 0.909% (3 of 3) |
| steady 11 share.2:00 | 7.500% | 7.940% · 7.980% · 7.439% (3 of 3) |
| steady 11 share.3:00 | 31.307% | 31.255% · 29.214% · 30.778% (3 of 3) |
| steady 11 share.4:00 | 75.072% | 78.775% · 72.741% · 74.403% (3 of 3) |
| steady 11 finish | 4:23:19 | 4:17:49 · 4:25:30 · 4:23:30 (3 of 3) |
| steady 11 player.share | 58.2% (from 27 min) | 58.0% (from 23 min) · 57.5% (from 109 min) · 55.6% (from 26 min) (3 of 3) |
| steady 11 cadence.0-30 | 34 s | 34 s · 34 s · 34 s (3 of 3) |
| steady 11 cadence.30-180 | 53 s | 52 s · 54 s · 53 s (3 of 3) |
| steady 11 cadence.180+ | 107 s | 97 s · 109 s · 98 s (3 of 3) |
| steady 11 cadence.max | 3:57 | **4:11** · 3:41 · 3:58 (2 of 3) |
| steady 11 catalog.last | 232 of 232 levels; the last at 4:08:57, 84.277% | 231 of 231 levels; the last at 4:04:34, 83.728% · 231 of 231 levels; the last at 4:12:16, 85.370% · 231 of 231 levels; the last at 4:10:17, 84.550% (3 of 3) |
| steady 11 novelty.median | 4:44 | 4:42 · 5:05 · 5:10 (3 of 3) |
| steady 11 novelty.max | 14:44 | 12:33 · **16:04** · 13:07 (2 of 3) |
| steady 11 milestone.gap | longest 12:51 (50% to 60%, 3:30:33 to 3:43:24); shortest 2:25 (1,000 to 2,000, 0:05:52 to 0:08:17) | longest 12:33 (50% to 60%, 3:28:53 to 3:41:26); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:55 (16% to 20%, 2:28:15 to 2:41:10); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 12:17 (50% to 60%, 3:31:40 to 3:43:57); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) |
| steady 11 milestone.floor | shortest 6:35 (1,250,000 to 1,500,000, 1:36:53 to 1:43:28) | shortest 6:31 (1,250,000 to 1,500,000, 1:33:56 to 1:40:27) · shortest 6:35 (1,250,000 to 1,500,000, 1:34:58 to 1:41:33) · shortest 6:39 (1,250,000 to 1,500,000, 1:35:36 to 1:42:16) (3 of 3) |
| steady 11 payback.min | 90.2 s | 77.9 s · 77.9 s · 77.9 s (3 of 3) |
| steady 11 payback.start | 95.6 s | 97.4 s · 97.4 s · 97.4 s (3 of 3) |
| steady 11 payback.rise.seed | 0-30: 6:50; 30-60: 14:53; 60-90: 28:02; 90-120: 19:36; 120-150: 25:18; 150-180: 43:53; 180-210: 32:20; 210-240: 49:28 | **0-30: 6:57; 30-60: 14:01; 60-90: 17:47; 90-120: 19:38; 120-150: 37:55; 150-180: 45:20; 180-210: 38:49; 210-240: 39:59** · **0-30: 8:12; 30-60: 12:39; 60-90: 20:11; 90-120: 19:00; 120-150: 45:47; 150-180: 49:31; 180-210: 39:14; 210-240: 42:28** · **0-30: 7:30; 30-60: 14:55; 60-90: 23:00; 90-120: 20:59; 120-150: 37:55; 150-180: 42:55; 180-210: 46:30; 210-240: 43:53** (0 of 3) |
| steady 11 payback.outliers | 4 of 127: tweezers.speed 3 at 48:50 7.7x, paper.premium 1 at 49:20 8.8x, paper.premium 2 at 50:27 13.2x, crew.botSpeed 4 at 191:12 3.9x | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) |
| steady 11 payback.time | 41 bought, 30 chosen, 11 random; saving 0.3 s to 7.3 s a minute, median 1.2 s | 41 bought, 30 chosen, 11 random; saving 0.3 s to 4.6 s a minute, median 1.2 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 3.9 s a minute, median 1.4 s · 41 bought, 34 chosen, 7 random; saving 0.3 s to 3.9 s a minute, median 1.4 s (3 of 3) |
| steady 11 payback.unseen | 9 bought: tweezers.speed 4 at 62:37 (random), paper.premium 3 at 72:08 (random), tweezers.multi 1 at 81:29 (random), tweezers.multi 2 at 94:38 (random), paper.premium 4 at 102:54 (random), tweezers.speed 5 at 118:55 (random), tweezers.multi 3 at 158:08 (random), tweezers.speed 6 at 174:29 (random), paper.premium 5 at 178:26 (random) | 12 bought: tweezers.speed 3 at 86:54 (random), tweezers.speed 4 at 86:54 (random), tweezers.speed 5 at 90:29 (random), paper.premium 1 at 91:42 (random), tweezers.multi 1 at 93:36 (random), tweezers.speed 6 at 103:39 (random), tweezers.multi 2 at 114:19 (random), tweezers.multi 3 at 129:04 (random), paper.premium 2 at 143:16 (random), paper.premium 3 at 151:53 (random), paper.premium 4 at 168:03 (random), paper.premium 5 at 171:38 (random) · 12 bought: tweezers.speed 3 at 37:01 (random), paper.premium 1 at 52:42 (random), paper.premium 2 at 63:21 (random), tweezers.speed 4 at 74:11 (random), tweezers.speed 5 at 78:04 (random), tweezers.multi 1 at 79:49 (random), paper.premium 3 at 83:04 (random), tweezers.multi 2 at 91:04 (random), paper.premium 4 at 103:36 (random), paper.premium 5 at 108:31 (random), tweezers.speed 6 at 109:19 (random), tweezers.multi 3 at 146:34 (random) · 12 bought: tweezers.speed 3 at 48:18 (random), paper.premium 1 at 50:05 (random), paper.premium 2 at 74:12 (random), paper.premium 3 at 85:56 (random), tweezers.speed 4 at 85:56 (random), paper.premium 4 at 111:34 (random), tweezers.speed 5 at 111:34 (random), paper.premium 5 at 115:58 (random), tweezers.speed 6 at 122:17 (random), tweezers.multi 1 at 124:22 (random), tweezers.multi 2 at 124:52 (random), tweezers.multi 3 at 139:38 (random) (3 of 3) |
| steady 11 tool.ahead | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.45x, fan with the Glazier 1.78x | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) |
| steady 11 tool.ahead.play | brush 3.24x, scraper 1.95x, vac 1.54x, Glazier 1.55x, fan with the Glazier 2.28x | brush 3.23x, scraper 2.02x, vac 1.54x, Glazier 1.62x, fan with the Glazier 2.43x · brush 3.31x, scraper 2.04x, vac 1.28x, Glazier 1.61x, fan with the Glazier 1.40x · brush 3.17x, scraper 1.58x, vac 1.32x, Glazier 1.36x, fan with the Glazier 2.09x (3 of 3) |
| steady 11 tool.ahead.shift | brush 3.91x, scraper 1.80x, vac 1.60x, Glazier 1.76x, fan with the Glazier 1.20x | brush 3.93x, scraper 1.77x, vac 1.65x, Glazier 1.48x, fan with the Glazier 1.58x · **brush 4.78x, scraper 1.58x, vac 1.30x, Glazier 2.64x, fan with the Glazier 0.82x** · **brush 3.95x, scraper 1.25x, vac 1.48x, Glazier 1.55x, fan with the Glazier 0.95x** (1 of 3) |
| steady 11 removal.rising.seed | 5 < 20 < 54 < 74 < 117 < 200 < 282 < 458 < 488 < 553 < 743 < 932 < 1237 < 1581 < 1760 < 2392 < 2657 < 2837 < 3192 < **3014** < 3397 < 3697 < 4772 < 4842 < 5276 < 6989 /s | **5 < 22 < 53 < 70 < 140 < 211 < 327 < 491 < 589 < 554 < 745 < 952 < 1297 < 1581 < 1861 < 1840 < 2468 < 3160 < 3115 < 3173 < 3943 < 4152 < 4806 < 5693 < 6302 /s** · **5 < 23 < 52 < 76 < 129 < 205 < 307 < 438 < 571 < 592 < 773 < 1007 < 1321 < 1277 < 1899 < 1603 < 2420 < 2598 < 2684 < 3345 < 3492 < 3945 < 4487 < 4838 < 5311 < 7169 /s** · **5 < 22 < 52 < 73 < 118 < 207 < 328 < 483 < 489 < 587 < 656 < 876 < 1098 < 1478 < 1990 < 2079 < 2651 < 2926 < 2642 < 3392 < 3440 < 3904 < 4758 < 4705 < 5095 < 7367 /s** (0 of 3) |
| steady 11 tickets.pace | 36 by 263:19, one every 6:40; 40 done | 36 by 257:49, one every 6:34; 40 done · 36 by 265:30, one every 6:45; 40 done · 36 by 263:30, one every 6:42; 40 done (3 of 3) |
| steady 11 finds.pace | 24 by 263:19, one every 10:58 | 25 by 257:49, one every 10:19 · 25 by 265:30, one every 10:37 · 24 by 263:30, one every 10:59 (3 of 3) |
| steady 11 loops.15 | longest gap 11:16 | longest gap 7:15 · longest gap 7:56 · longest gap 8:17 (3 of 3) |
| steady 11 loops.45 | longest gap 12:51 | longest gap 12:33 · longest gap 12:02 · longest gap 12:17 (3 of 3) |
| steady 11 stars.share | 162 by 263:19 (71%); 16 perks taken | 164 by 257:49 (72%); 16 perks taken · 164 by 265:30 (72%); 16 perks taken · 169 by 263:30 (74%); 17 perks taken (3 of 3) |
| steady 22 first.pluck | 1.3 s | 1.3 s · 1.3 s · 1.3 s (3 of 3) |
| steady 22 first.sale | 11.1 s | 11.1 s · 11.1 s · 11.1 s (3 of 3) |
| steady 22 first.purchase | 12.1 s | 12.1 s · 12.1 s · 12.1 s (3 of 3) |
| steady 22 first.brush | 3:10 | 3:03 · 2:56 · 3:03 (3 of 3) |
| steady 22 first.tile | 2:40 | 2:33 · 2:35 · 2:33 (3 of 3) |
| steady 22 buys.10 | 20 | 20 · 20 · 20 (3 of 3) |
| steady 22 buys.30 | 48 | 49 · 50 · 50 (3 of 3) |
| steady 22 first.inlet | 18:13 | 18:49 · 19:26 · 19:00 (3 of 3) |
| steady 22 first.cert2 | 20:07 | 18:55 · 18:40 · 19:17 (3 of 3) |
| steady 22 first.crew | 22:32 | 21:26 · 21:45 · 21:25 (3 of 3) |
| steady 22 share.0:30 | 0.137% | 0.144% · 0.137% · 0.142% (3 of 3) |
| steady 22 share.1:00 | 0.830% | 0.848% · 0.885% · 0.931% (3 of 3) |
| steady 22 share.2:00 | 7.159% | 7.330% · 7.624% · 7.225% (3 of 3) |
| steady 22 share.3:00 | 30.704% | 29.174% · 29.704% · 29.596% (3 of 3) |
| steady 22 share.4:00 | 77.742% | 75.362% · 73.298% · 76.149% (3 of 3) |
| steady 22 finish | 4:18:50 | 4:23:06 · 4:25:45 · 4:21:49 (3 of 3) |
| steady 22 player.share | 57.4% (from 26 min) | 58.2% (from 26 min) · 59.1% (from 27 min) · 61.2% (from 109 min) (3 of 3) |
| steady 22 cadence.0-30 | 32 s | 34 s · 35 s · 35 s (3 of 3) |
| steady 22 cadence.30-180 | 55 s | 55 s · 53 s · 53 s (3 of 3) |
| steady 22 cadence.180+ | 100 s | 101 s · 118 s · 100 s (3 of 3) |
| steady 22 cadence.max | 4:00 | **4:13** · **4:03** · **4:15** (0 of 3) |
| steady 22 catalog.last | 232 of 232 levels; the last at 4:05:08, 82.862% | 231 of 231 levels; the last at 4:09:11, 83.485% · 231 of 231 levels; the last at 4:13:04, 86.767% · 231 of 231 levels; the last at 4:07:58, 83.173% (3 of 3) |
| steady 22 novelty.median | 5:03 | 4:53 · 5:18 · 4:31 (3 of 3) |
| steady 22 novelty.max | 20:38 | 13:18 · **15:30** · 11:45 (2 of 3) |
| steady 22 milestone.gap | longest 12:49 (100,000 to 200,000, 0:43:00 to 0:55:49); shortest 2:33 (1,000 to 2,000, 0:05:53 to 0:08:26) | longest 13:26 (100,000 to 200,000, 0:42:26 to 0:55:52); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:24 (50% to 60%, 3:33:04 to 3:45:28); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 11:54 (300,000 to 500,000, 1:00:23 to 1:12:17); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) |
| steady 22 milestone.floor | shortest 6:26 (1,250,000 to 1,500,000, 1:38:30 to 1:44:56) | shortest 6:34 (1,250,000 to 1,500,000, 1:37:40 to 1:44:13) · shortest 6:36 (500,000 to 700,000, 1:12:26 to 1:19:02) · shortest 6:42 (1,250,000 to 1,500,000, 1:37:53 to 1:44:35) (3 of 3) |
| steady 22 payback.min | 98.5 s | 77.9 s · 94.9 s · 77.9 s (3 of 3) |
| steady 22 payback.start | 104.3 s | 97.4 s · **4:07** · 97.4 s (2 of 3) |
| steady 22 payback.rise.seed | 0-30: 6:23; 30-60: 10:43; 60-90: 20:24; 90-120: 19:56; 120-150: 30:58; 150-180: 37:38; 180-210: 41:37; 210-240: 42:39 | **0-30: 6:43; 30-60: 12:28; 60-90: 18:10; 90-120: 18:55; 120-150: 36:59; 150-180: 46:54; 180-210: 40:02; 210-240: 35:55** · **0-30: 7:11; 30-60: 15:12; 60-90: 20:12; 90-120: 19:17; 120-150: 38:04; 150-180: 39:44; 180-210: 42:55; 210-240: 49:08** · **0-30: 7:03; 30-60: 13:34; 60-90: 19:09; 90-120: 19:41; 120-150: 32:27; 150-180: 48:49; 180-210: 45:51; 210-240: 39:12** (0 of 3) |
| steady 22 payback.outliers | 0 of 124 | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) |
| steady 22 payback.time | 41 bought, 28 chosen, 13 random; saving 0.2 s to 3.8 s a minute, median 1.1 s | 41 bought, 29 chosen, 12 random; saving 0.1 s to 3.9 s a minute, median 1.6 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.7 s a minute, median 1.2 s · 41 bought, 28 chosen, 13 random; saving 0.3 s to 4.3 s a minute, median 1.4 s (3 of 3) |
| steady 22 payback.unseen | 12 bought: tweezers.speed 3 at 40:32 (random), paper.premium 1 at 43:28 (random), tweezers.speed 4 at 68:29 (random), paper.premium 2 at 70:14 (random), tweezers.multi 1 at 71:11 (random), paper.premium 3 at 86:42 (random), paper.premium 4 at 98:37 (random), tweezers.speed 5 at 110:14 (random), tweezers.multi 2 at 116:16 (random), tweezers.multi 3 at 168:06 (random), paper.premium 5 at 168:36 (random), tweezers.speed 6 at 168:36 (random) | 12 bought: tweezers.speed 3 at 39:31 (random), paper.premium 1 at 39:54 (random), paper.premium 2 at 60:07 (random), tweezers.speed 4 at 66:56 (random), tweezers.multi 1 at 73:25 (random), paper.premium 3 at 80:54 (random), tweezers.multi 2 at 93:06 (random), tweezers.speed 5 at 98:15 (random), tweezers.multi 3 at 102:33 (random), paper.premium 4 at 119:18 (random), paper.premium 5 at 119:51 (random), tweezers.speed 6 at 126:36 (random) · 12 bought: tweezers.speed 3 at 48:46 (random), paper.premium 1 at 53:51 (random), paper.premium 2 at 55:59 (random), tweezers.speed 4 at 74:34 (random), paper.premium 3 at 90:26 (random), paper.premium 4 at 90:56 (random), tweezers.speed 5 at 98:40 (random), tweezers.speed 6 at 99:11 (random), tweezers.multi 1 at 101:14 (random), tweezers.multi 2 at 109:37 (random), paper.premium 5 at 119:45 (random), tweezers.multi 3 at 142:54 (random) · 12 bought: tweezers.speed 3 at 38:05 (random), paper.premium 1 at 54:50 (random), paper.premium 2 at 63:15 (random), tweezers.speed 4 at 77:51 (random), paper.premium 3 at 81:48 (random), tweezers.multi 1 at 102:48 (random), tweezers.speed 5 at 116:09 (random), tweezers.multi 2 at 123:16 (random), tweezers.multi 3 at 143:50 (random), tweezers.speed 6 at 145:24 (random), paper.premium 4 at 148:38 (random), paper.premium 5 at 151:31 (random) (3 of 3) |
| steady 22 tool.ahead | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.45x, fan with the Glazier 1.78x | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) |
| steady 22 tool.ahead.play | brush 3.20x, scraper 1.76x, vac 1.31x, Glazier 1.22x, fan with the Glazier 1.65x | brush 3.27x, scraper 1.92x, vac 1.46x, Glazier 1.43x, fan with the Glazier 1.88x · brush 3.14x, scraper 2.07x, vac 1.47x, Glazier 1.60x, fan with the Glazier 1.96x · brush 3.12x, scraper 2.20x, vac 1.77x, Glazier 1.59x, fan with the Glazier 1.79x (3 of 3) |
| steady 22 tool.ahead.shift | brush 3.75x, scraper 1.54x, vac 1.62x, Glazier 1.39x, fan with the Glazier 1.00x | brush 3.93x, scraper 1.56x, vac 1.49x, Glazier 1.50x, fan with the Glazier 1.43x · brush 4.36x, scraper 1.98x, vac 1.55x, Glazier 1.51x, fan with the Glazier 1.40x · **brush 3.92x, scraper 1.83x, vac 1.77x, Glazier 1.49x, fan with the Glazier 1.10x** (2 of 3) |
| steady 22 removal.rising.seed | 5 < 21 < 46 < 68 < 109 < 186 < 275 < 421 < 511 < 545 < 649 < 914 < 1210 < 1615 < 1946 < 2097 < 2519 < 2942 < 3182 < 3556 < **3516** < 4708 < **4207** < 5461 < 6747 /s | **5 < 22 < 49 < 68 < 109 < 193 < 259 < 426 < 541 < 553 < 709 < 906 < 1146 < 1306 < 1807 < 2057 < 2484 < 2638 < 2995 < 3449 < 3472 < 3926 < 4437 < 5904 < 4832 < 7266 /s** · **5 < 20 < 47 < 70 < 125 < 197 < 292 < 457 < 561 < 589 < 669 < 959 < 1140 < 1353 < 1834 < 1888 < 2375 < 2972 < 2490 < 3297 < 3624 < 3714 < 4617 < 5083 < 5053 < 6352 /s** · 5 < 22 < 47 < 68 < 127 < 218 < 283 < 382 < 511 < 565 < 696 < 859 < 1286 < 1479 < 1790 < 1938 < 2484 < 2737 < 3024 < 3112 < 3888 < 4125 < 4887 < 5338 < 5492 < 6689 /s (1 of 3) |
| steady 22 tickets.pace | 36 by 258:50, one every 6:35; 40 done | 36 by 263:06, one every 6:40; 40 done · 36 by 265:45, one every 6:43; 40 done · 36 by 261:49, one every 6:39; 40 done (3 of 3) |
| steady 22 finds.pace | 25 by 258:50, one every 10:21 | 23 by 263:06, one every 11:26 · 24 by 265:45, one every 11:04 · 23 by 261:49, one every 11:23 (3 of 3) |
| steady 22 loops.15 | longest gap 9:14 | longest gap 9:04 · longest gap 9:03 · longest gap 8:24 (3 of 3) |
| steady 22 loops.45 | longest gap 11:20 | longest gap 12:42 · longest gap 12:24 · longest gap 10:29 (3 of 3) |
| steady 22 stars.share | 164 by 258:50 (72%); 16 perks taken | 160 by 263:06 (70%); 16 perks taken · 162 by 265:45 (71%); 16 perks taken · 160 by 261:49 (70%); 16 perks taken (3 of 3) |
| steady 33 first.pluck | 1.3 s | 1.3 s · 1.3 s · 1.3 s (3 of 3) |
| steady 33 first.sale | 11.1 s | 11.1 s · 11.1 s · 11.1 s (3 of 3) |
| steady 33 first.purchase | 12.1 s | 12.1 s · 12.1 s · 12.1 s (3 of 3) |
| steady 33 first.brush | 3:19 | 3:17 · 3:03 · 2:55 (3 of 3) |
| steady 33 first.tile | 2:44 | 2:42 · 2:34 · 2:35 (3 of 3) |
| steady 33 buys.10 | 21 | 20 · 21 · 20 (3 of 3) |
| steady 33 buys.30 | 50 | 50 · 50 · 50 (3 of 3) |
| steady 33 first.inlet | 14:52 | 14:50 · 14:45 · 19:22 (3 of 3) |
| steady 33 first.cert2 | 18:25 | 19:13 · 18:25 · 19:32 (3 of 3) |
| steady 33 first.crew | 20:24 | 20:23 · 20:26 · 20:48 (3 of 3) |
| steady 33 share.0:30 | 0.153% | 0.153% · 0.151% · 0.149% (3 of 3) |
| steady 33 share.1:00 | 0.938% | 0.966% · 0.989% · 0.956% (3 of 3) |
| steady 33 share.2:00 | 7.816% | 8.501% · 8.506% · 8.203% (3 of 3) |
| steady 33 share.3:00 | 30.885% | 32.028% · 31.944% · 31.527% (3 of 3) |
| steady 33 share.4:00 | 77.181% | 78.775% · **80.265%** · 78.757% (2 of 3) |
| steady 33 finish | 4:20:09 | 4:18:33 · 4:17:29 · 4:18:45 (3 of 3) |
| steady 33 player.share | 58.7% (from 26 min) | 61.8% (from 25 min) · 58.8% (from 105 min) · 59.9% (from 108 min) (3 of 3) |
| steady 33 cadence.0-30 | 32 s | 33 s · 30 s · 32 s (3 of 3) |
| steady 33 cadence.30-180 | 55 s | 51 s · 53 s · 53 s (3 of 3) |
| steady 33 cadence.180+ | 101 s | 95 s · 99 s · 99 s (3 of 3) |
| steady 33 cadence.max | 3:32 | 3:46 · 3:31 · 3:58 (3 of 3) |
| steady 33 catalog.last | 232 of 232 levels; the last at 4:06:05, 83.085% | 231 of 231 levels; the last at 4:04:38, 85.163% · 231 of 231 levels; the last at 4:02:23, 82.387% · 231 of 231 levels; the last at 4:05:52, 85.705% (3 of 3) |
| steady 33 novelty.median | 5:24 | 4:45 · 5:06 · 4:42 (3 of 3) |
| steady 33 novelty.max | 15:15 | **15:13** · 12:45 · 11:48 (2 of 3) |
| steady 33 milestone.gap | longest 14:47 (15% to 20%, 2:24:45 to 2:39:33); shortest 2:22 (1,000 to 2,000, 0:05:57 to 0:08:19) | longest 11:49 (60% to 70%, 3:39:55 to 3:51:43); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 12:00 (50% to 60%, 3:27:25 to 3:39:25); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:15 (16% to 20%, 2:26:45 to 2:38:59); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) |
| steady 33 milestone.floor | shortest 6:38 (40% to 45%, 3:15:09 to 3:21:47) | shortest 6:01 (1,250,000 to 1,500,000, 1:35:19 to 1:41:20) · shortest 6:39 (200,000 to 300,000, 0:52:40 to 0:59:19) · shortest 6:32 (200,000 to 300,000, 0:53:27 to 0:59:59) (3 of 3) |
| steady 33 payback.min | 85.4 s | 77.9 s · 77.9 s · 77.9 s (3 of 3) |
| steady 33 payback.start | 95.6 s | 97.4 s · 97.4 s · 97.4 s (3 of 3) |
| steady 33 payback.rise.seed | 0-30: 7:19; 30-60: 15:30; 60-90: 22:27; 90-120: 18:34; 120-150: 33:00; 150-180: 37:45; 180-210: 39:32; 210-240: 28:25 | **0-30: 7:16; 30-60: 14:01; 60-90: 21:45; 90-120: 19:25; 120-150: 37:51; 150-180: 42:04; 180-210: 35:15; 210-240: 32:38** · **0-30: 6:57; 30-60: 13:21; 60-90: 22:16; 90-120: 19:18; 120-150: 38:32; 150-180: 35:22; 180-210: 38:48; 210-240: 30:33** · **0-30: 8:01; 30-60: 13:29; 60-90: 20:43; 90-120: 19:23; 120-150: 37:27; 150-180: 46:31; 180-210: 42:43; 210-240: 43:28** (0 of 3) |
| steady 33 payback.outliers | 3 of 125: paper.premium 1 at 48:51 19.2x, crew.swarm 4 at 211:50 3.2x, crew.swarm 6 at 229:16 3.1x | 0 of 123 · **1 of 123: ride.deck 1 at 136:14 4.2x** · 0 of 123 (2 of 3) |
| steady 33 payback.time | 41 bought, 26 chosen, 15 random; saving 0.3 s to 7.3 s a minute, median 1.3 s | 41 bought, 31 chosen, 10 random; saving 0.2 s to 4.0 s a minute, median 1.2 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.1 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.0 s to 4.0 s a minute, median 1.5 s (3 of 3) |
| steady 33 payback.unseen | 11 bought: tweezers.speed 3 at 41:00 (random), paper.premium 2 at 52:33 (random), tweezers.speed 4 at 70:24 (random), tweezers.multi 1 at 114:03 (random), tweezers.speed 5 at 115:08 (random), paper.premium 3 at 115:08 (random), paper.premium 4 at 116:59 (random), tweezers.multi 2 at 117:30 (random), tweezers.multi 3 at 128:24 (random), tweezers.speed 6 at 150:08 (random), paper.premium 5 at 218:06 (random) | 12 bought: tweezers.speed 3 at 40:18 (random), paper.premium 1 at 43:24 (random), paper.premium 2 at 58:41 (random), tweezers.speed 4 at 62:30 (random), paper.premium 3 at 89:27 (random), tweezers.multi 1 at 93:16 (random), paper.premium 4 at 93:46 (random), tweezers.multi 2 at 104:30 (random), tweezers.speed 5 at 104:30 (random), tweezers.multi 3 at 112:54 (random), tweezers.speed 6 at 112:54 (random), paper.premium 5 at 119:34 (random) · 12 bought: tweezers.speed 3 at 44:47 (random), paper.premium 1 at 45:45 (random), paper.premium 2 at 55:05 (random), tweezers.speed 4 at 89:06 (random), paper.premium 3 at 93:21 (random), paper.premium 4 at 94:21 (random), paper.premium 5 at 96:46 (random), tweezers.multi 1 at 110:39 (random), tweezers.speed 5 at 148:50 (random), tweezers.multi 2 at 152:59 (random), tweezers.speed 6 at 159:11 (random), tweezers.multi 3 at 178:21 (random) · 12 bought: tweezers.speed 3 at 80:12 (random), paper.premium 1 at 81:22 (random), paper.premium 2 at 81:22 (random), tweezers.speed 4 at 83:19 (random), tweezers.multi 1 at 86:16 (random), tweezers.speed 5 at 89:08 (random), paper.premium 3 at 89:41 (random), tweezers.multi 2 at 95:27 (random), tweezers.speed 6 at 111:07 (random), paper.premium 4 at 145:55 (random), paper.premium 5 at 163:51 (random), tweezers.multi 3 at 169:03 (random) (3 of 3) |
| steady 33 tool.ahead | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) |
| steady 33 tool.ahead.play | brush 3.72x, scraper 2.27x, vac 1.57x, Glazier 1.53x, fan with the Glazier 1.84x | brush 3.19x, scraper 1.95x, vac 1.39x, Glazier 1.60x, fan with the Glazier 2.03x · brush 3.28x, scraper 1.90x, vac 1.51x, Glazier 1.34x, fan with the Glazier 1.72x · brush 3.35x, scraper 2.20x, vac 1.63x, Glazier 1.57x, fan with the Glazier 1.68x (3 of 3) |
| steady 33 tool.ahead.shift | brush 4.12x, scraper 1.91x, vac 1.70x, Glazier 1.51x, fan with the Glazier 1.48x | **brush 4.11x, scraper 1.82x, vac 1.44x, Glazier 1.33x, fan with the Glazier 1.30x** · **brush 3.91x, scraper 1.76x, vac 1.68x, Glazier 1.69x, fan with the Glazier 1.02x** · **brush 4.41x, scraper 1.76x, vac 1.51x, Glazier 1.96x, fan with the Glazier 1.17x** (0 of 3) |
| steady 33 removal.rising.seed | 5 < 25 < 50 < 72 < 127 < 212 < 281 < 459 < **457** < 589 < 742 < 1074 < 1412 < 1558 < 1645 < 1858 < 2661 < 2944 < 3025 < 3663 < **3491** < 3703 < 4703 < 5656 < 6165 /s | **5 < 24 < 51 < 69 < 128 < 229 < 321 < 459 < 504 < 601 < 882 < 1178 < 1297 < 1671 < 1778 < 2056 < 2530 < 2985 < 2931 < 3603 < 3329 < 4825 < 4243 < 5546 < 6663 /s** · **5 < 25 < 49 < 72 < 136 < 231 < 307 < 501 < 585 < 613 < 848 < 1082 < 1239 < 1558 < 1694 < 2205 < 2838 < 2739 < 3220 < 3400 < 3790 < 4403 < 5783 < 4704 < 6773 /s** · **5 < 20 < 54 < 69 < 133 < 220 < 309 < 460 < 532 < 584 < 826 < 1084 < 1237 < 1380 < 2118 < 1651 < 2813 < 3013 < 2693 < 3648 < 3678 < 4735 < 4672 < 5304 < 6265 /s** (0 of 3) |
| steady 33 tickets.pace | 36 by 260:09, one every 6:35; 40 done | 36 by 258:33, one every 6:33; 40 done · 36 by 257:29, one every 6:29; 40 done · 36 by 258:45, one every 6:33; 40 done (3 of 3) |
| steady 33 finds.pace | 22 by 260:09, one every 11:50 | 22 by 258:33, one every 11:45 · 23 by 257:29, one every 11:12 · 22 by 258:45, one every 11:46 (3 of 3) |
| steady 33 loops.15 | longest gap 12:03 | longest gap 9:08 · longest gap 10:06 · longest gap 9:29 (3 of 3) |
| steady 33 loops.45 | longest gap 13:19 | longest gap 11:27 · longest gap 12:00 · longest gap 11:24 (3 of 3) |
| steady 33 stars.share | 157 by 260:09 (69%); 16 perks taken | 157 by 258:33 (69%); 16 perks taken · 159 by 257:29 (70%); 16 perks taken · 157 by 258:45 (69%); 16 perks taken (3 of 3) |
| steady 44 first.pluck | 1.3 s | 1.3 s · 1.3 s · 1.3 s (3 of 3) |
| steady 44 first.sale | 11.1 s | 11.1 s · 11.1 s · 11.1 s (3 of 3) |
| steady 44 first.purchase | 12.1 s | 12.1 s · 12.1 s · 12.1 s (3 of 3) |
| steady 44 first.brush | 3:15 | 3:03 · 3:03 · 3:03 (3 of 3) |
| steady 44 first.tile | 2:40 | 2:33 · 2:33 · 2:33 (3 of 3) |
| steady 44 buys.10 | 21 | 20 · 20 · 20 (3 of 3) |
| steady 44 buys.30 | 50 | 50 · 50 · 51 (3 of 3) |
| steady 44 first.inlet | 18:57 | 18:50 · 19:05 · 19:16 (3 of 3) |
| steady 44 first.cert2 | 18:11 | 18:59 · 18:37 · 18:43 (3 of 3) |
| steady 44 first.crew | 20:16 | 20:58 · 20:19 · 20:28 (3 of 3) |
| steady 44 share.0:30 | 0.141% | 0.143% · 0.142% · 0.143% (3 of 3) |
| steady 44 share.1:00 | 0.893% | 0.876% · 0.877% · 0.875% (3 of 3) |
| steady 44 share.2:00 | 6.719% | 7.369% · 7.121% · 8.477% (3 of 3) |
| steady 44 share.3:00 | 28.632% | 27.432% · 28.478% · 30.939% (3 of 3) |
| steady 44 share.4:00 | 74.505% | 73.920% · 74.417% · 77.309% (3 of 3) |
| steady 44 finish | 4:22:40 | 4:25:04 · 4:24:47 · 4:20:02 (3 of 3) |
| steady 44 player.share | 57.2% (from 22 min) | 58.7% (from 27 min) · 59.9% (from 113 min) · 55.6% (from 108 min) (3 of 3) |
| steady 44 cadence.0-30 | 32 s | 33 s · 33 s · 31 s (3 of 3) |
| steady 44 cadence.30-180 | 53 s | 55 s · 55 s · 52 s (3 of 3) |
| steady 44 cadence.180+ | 95 s | 104 s · 107 s · 85 s (3 of 3) |
| steady 44 cadence.max | 4:12 | **4:03** · 3:40 · 3:52 (2 of 3) |
| steady 44 catalog.last | 232 of 232 levels; the last at 4:09:34, 84.954% | 231 of 231 levels; the last at 4:10:57, 84.237% · 231 of 231 levels; the last at 4:09:24, 83.153% · 231 of 231 levels; the last at 4:03:49, 81.571% (3 of 3) |
| steady 44 novelty.median | 4:17 | 4:39 · 4:53 · 4:55 (3 of 3) |
| steady 44 novelty.max | 15:18 | 13:46 · 12:53 · 13:12 (3 of 3) |
| steady 44 milestone.gap | longest 12:40 (15% to 20%, 2:29:30 to 2:42:10); shortest 2:19 (1,000 to 2,000, 0:05:54 to 0:08:13) | longest 12:13 (50% to 60%, 3:34:42 to 3:46:55); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 12:53 (50% to 60%, 3:33:39 to 3:46:31); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 11:54 (50% to 60%, 3:30:32 to 3:42:26); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) |
| steady 44 milestone.floor | shortest 6:17 (45% to 50%, 3:26:52 to 3:33:09) | shortest 6:11 (1,250,000 to 1,500,000, 1:37:16 to 1:43:27) · shortest 6:23 (45% to 50%, 3:27:16 to 3:33:39) · shortest 6:08 (1,250,000 to 1,500,000, 1:33:16 to 1:39:24) (3 of 3) |
| steady 44 payback.min | 90.2 s | 77.9 s · 77.9 s · 77.9 s (3 of 3) |
| steady 44 payback.start | 95.6 s | 97.4 s · 97.4 s · 97.4 s (3 of 3) |
| steady 44 payback.rise.seed | 0-30: 7:28; 30-60: 13:29; 60-90: 20:51; 90-120: 20:06; 120-150: 33:54; 150-180: 36:38; 180-210: 35:23; 210-240: 33:12 | **0-30: 7:19; 30-60: 13:29; 60-90: 20:36; 90-120: 19:01; 120-150: 43:46; 150-180: 40:16; 180-210: 34:31; 210-240: 40:49** · **0-30: 6:38; 30-60: 11:22; 60-90: 18:32; 90-120: 17:41; 120-150: 31:09; 150-180: 44:05; 180-210: 40:18; 210-240: 46:47** · **0-30: 6:43; 30-60: 13:08; 60-90: 21:16; 90-120: 20:51; 120-150: 37:51; 150-180: 47:48; 180-210: 42:27; 210-240: 31:37** (0 of 3) |
| steady 44 payback.outliers | 5 of 127: tweezers.speed 3 at 50:15 3.9x, paper.premium 1 at 50:45 15.0x, tweezers.speed 6 at 187:29 8.1x, crew.botSpeed 4 at 192:24 3.4x, crew.swarm 6 at 231:06 3.3x | **1 of 123: ride.deck 1 at 141:42 3.0x** · 0 of 123 · 0 of 123 (2 of 3) |
| steady 44 payback.time | 41 bought, 30 chosen, 11 random; saving 0.3 s to 7.3 s a minute, median 1.3 s | 41 bought, 27 chosen, 14 random; saving 0.0 s to 4.7 s a minute, median 1.5 s · 41 bought, 35 chosen, 6 random; saving 0.2 s to 5.1 s a minute, median 1.4 s · 41 bought, 33 chosen, 8 random; saving 0.2 s to 5.0 s a minute, median 1.1 s (3 of 3) |
| steady 44 payback.unseen | 9 bought: tweezers.speed 4 at 82:29 (random), paper.premium 2 at 87:49 (random), tweezers.speed 5 at 96:24 (random), tweezers.multi 1 at 101:17 (random), paper.premium 3 at 101:17 (random), paper.premium 4 at 104:14 (random), tweezers.multi 2 at 122:57 (random), tweezers.multi 3 at 133:39 (random), paper.premium 5 at 172:16 (random) | 12 bought: tweezers.speed 3 at 36:01 (random), paper.premium 1 at 47:26 (random), paper.premium 2 at 60:14 (random), paper.premium 3 at 82:32 (random), tweezers.speed 4 at 83:05 (random), tweezers.speed 5 at 96:13 (random), paper.premium 4 at 96:45 (random), tweezers.multi 1 at 96:45 (random), tweezers.multi 2 at 98:13 (random), tweezers.speed 6 at 100:26 (random), tweezers.multi 3 at 107:09 (random), paper.premium 5 at 108:03 (random) · 12 bought: tweezers.speed 3 at 48:00 (random), paper.premium 1 at 55:04 (random), paper.premium 2 at 81:58 (random), tweezers.speed 4 at 81:58 (random), tweezers.speed 5 at 82:55 (random), tweezers.multi 1 at 91:45 (random), paper.premium 3 at 91:45 (random), paper.premium 4 at 103:33 (random), tweezers.speed 6 at 108:32 (random), paper.premium 5 at 109:35 (random), tweezers.multi 2 at 116:08 (random), tweezers.multi 3 at 120:26 (random) · 12 bought: tweezers.speed 3 at 45:50 (random), tweezers.speed 4 at 78:49 (random), paper.premium 1 at 81:34 (random), paper.premium 2 at 83:37 (random), paper.premium 3 at 83:37 (random), tweezers.speed 5 at 84:58 (random), paper.premium 4 at 98:20 (random), tweezers.speed 6 at 103:41 (random), tweezers.multi 1 at 105:12 (random), tweezers.multi 2 at 106:22 (random), tweezers.multi 3 at 107:28 (random), paper.premium 5 at 111:59 (random) (3 of 3) |
| steady 44 tool.ahead | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.76x | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x (3 of 3) |
| steady 44 tool.ahead.play | brush 3.58x, scraper 1.76x, vac 1.82x, Glazier 1.51x, fan with the Glazier 2.02x | brush 3.27x, scraper 1.83x, vac 1.46x, Glazier 1.44x, fan with the Glazier 1.73x · brush 3.22x, scraper 1.80x, vac 1.92x, Glazier 1.46x, fan with the Glazier 2.07x · brush 3.11x, scraper 1.78x, vac 1.46x, Glazier 1.42x, fan with the Glazier 2.16x (3 of 3) |
| steady 44 tool.ahead.shift | brush 3.88x, scraper 1.30x, vac 2.26x, Glazier 1.37x, fan with the Glazier 1.40x | **brush 4.03x, scraper 1.48x, vac 0.91x, Glazier 1.15x, fan with the Glazier 1.00x** · brush 3.95x, scraper 1.47x, vac 2.05x, Glazier 1.71x, fan with the Glazier 1.92x · **brush 3.91x, scraper 1.37x, vac 1.74x, Glazier 2.03x, fan with the Glazier 1.10x** (1 of 3) |
| steady 44 removal.rising.seed | 5 < 22 < 47 < 69 < 121 < 204 < 280 < 363 < 470 < **467** < 648 < 823 < 1212 < 1485 < 1671 < 2003 < 2366 < 2737 < 2946 < 3409 < 3482 < 4290 < 4727 < 5164 < 5778 < 6857 /s | **5 < 22 < 48 < 65 < 120 < 199 < 300 < 377 < 539 < 589 < 698 < 896 < 1088 < 1360 < 1717 < 1785 < 2134 < 2422 < 3034 < 3228 < 3852 < 3751 < 4707 < 5769 < 4723 < 7391 /s** · **5 < 22 < 47 < 66 < 117 < 202 < 286 < 367 < 524 < 501 < 706 < 886 < 1076 < 1461 < 1744 < 1785 < 2510 < 2606 < 2857 < 3292 < 3590 < 3592 < 5015 < 5708 < 4918 < 7341 /s** · 5 < 22 < 48 < 70 < 125 < 189 < 326 < 491 < 604 < 679 < 800 < 1082 < 1100 < 1374 < 1892 < 1923 < 2660 < 2811 < 2902 < 3121 < 3802 < 4197 < 4819 < 5438 < 6296 /s (1 of 3) |
| steady 44 tickets.pace | 36 by 262:40, one every 6:41; 40 done | 36 by 265:04, one every 6:42; 40 done · 36 by 264:47, one every 6:42; 40 done · 36 by 260:02, one every 6:37; 40 done (3 of 3) |
| steady 44 finds.pace | 25 by 262:40, one every 10:30 | 24 by 265:04, one every 11:03 · **22 by 264:47, one every 12:02** · 24 by 260:02, one every 10:50 (2 of 3) |
| steady 44 loops.15 | longest gap 8:19 | longest gap 11:35 · longest gap 8:31 · longest gap 7:38 (3 of 3) |
| steady 44 loops.45 | longest gap 12:40 | longest gap 12:13 · longest gap 10:00 · longest gap 11:54 (3 of 3) |
| steady 44 stars.share | 164 by 262:40 (72%); 16 perks taken | 161 by 265:04 (71%); 16 perks taken · 157 by 264:47 (69%); 16 perks taken · 162 by 260:02 (71%); 16 perks taken (3 of 3) |
| steady pooled payback.rise | 0-30: 6:48 (121); 30-60: 13:39 (117); 60-90: 20:56 (52); 90-120: 19:30 (70); 120-150: 31:34 (60); 150-180: 36:54 (51); 180-210: 34:54 (56); 210-240: 38:53 (62) | 0-30: 7:02 (122); 30-60: 13:35 (106); 60-90: 19:13 (54); 90-120: 19:05 (71); 120-150: 38:36 (54); 150-180: 43:13 (61); 180-210: 38:49 (41); 210-240: 37:35 (70) · 0-30: 7:12 (122); 30-60: 12:59 (108); 60-90: 21:04 (52); 90-120: 19:00 (70); 120-150: 38:54 (55); 150-180: 40:02 (60); 180-210: 42:46 (44); 210-240: 41:35 (64) · **0-30: 7:12 (123); 30-60: 13:29 (107); 60-90: 21:01 (53); 90-120: 20:33 (72); 120-150: 35:19 (56); 150-180: 46:14 (59); 180-210: 45:25 (39); 210-240: 39:12 (65)** (2 of 3) |
| steady pooled removal.rising | 5 < 22 < 50 < 71 < 119 < 198 < 277 < 405 < 476 < 540 < 685 < 891 < 1234 < 1529 < 1752 < 2017 < 2496 < 2837 < 3097 < 3324 < 3465 < 4020 < 4613 < 5271 < 5922 /s | 5 < 22 < 51 < 69 < 125 < 210 < 297 < 427 < 542 < 577 < 756 < 997 < 1223 < 1444 < 1809 < 1940 < 2421 < 2827 < 2980 < 3385 < 3748 < 4085 < 4644 < 5510 < 5838 /s · 5 < 22 < 49 < 70 < 130 < 211 < 293 < 430 < 560 < 583 < 750 < 974 < 1202 < 1369 < 1783 < 1889 < 2553 < 2737 < 2869 < 3387 < 3648 < 3924 < 4913 < 5140 < 5624 /s · **5 < 21 < 50 < 70 < 127 < 205 < 303 < 455 < 529 < 592 < 735 < 961 < 1176 < 1389 < 1899 < 1882 < 2555 < 2888 < 2860 < 3184 < 3752 < 4179 < 4767 < 5129 < 5713 /s** (2 of 3) |
| expert house share.1:00 | 2.233% | 2.180% |
| expert 11 share.0:30 | 0.284% | 0.282% |
| expert 11 share.1:00 | 2.300% | 2.205% |
| expert 22 share.0:30 | 0.295% | 0.296% |
| expert 22 share.1:00 | 2.362% | 2.345% |
| expert 33 share.1:00 | 2.255% | 2.253% |
| expert 44 share.1:00 | 2.146% | 2.252% |
| casual house share.1:00 | 0.247% | 0.248% |
| casual 11 share.1:00 | 0.258% | 0.260% |
| casual 22 share.1:00 | 0.244% | 0.246% |
| casual 33 share.0:30 | 0.036% | 0.037% |
| casual 33 share.1:00 | 0.267% | 0.262% |
| casual 44 share.1:00 | 0.240% | 0.242% |
| expert house finish | 3:27:05 | 3:25:29 |
| expert 11 finish | 3:23:07 | 3:24:06 |
| expert 22 finish | 3:20:12 | 3:29:05 |
| expert 33 finish | 3:26:34 | 3:30:27 |
| expert 44 finish | 3:22:26 | 3:26:54 |
| casual house finish | 6:23:42 | 6:16:49 |
| casual 11 finish | 6:23:50 | 6:18:59 |
| casual 22 finish | 6:20:16 | 6:17:51 |
| casual 33 finish | 6:15:23 | 6:23:36 |
| casual 44 finish | 6:15:27 | 6:18:29 |
| best house finish | 4:22:58 | 4:21:19 |
| best house share.2:00 vs reference | 1.05x | 0.99x · 1.01x · 1.05x |
| best 11 finish | 4:22:42 | 4:24:20 |
| best 11 share.2:00 vs reference | 0.92x | 0.94x · 0.94x · 1.01x |
| best 22 finish | 4:20:40 | 4:22:46 |
| best 22 share.2:00 vs reference | 0.93x | 0.98x · 0.94x · 0.99x |
| best 33 finish | 4:21:41 | 4:24:35 |
| best 33 share.2:00 vs reference | 0.86x | 0.84x · 0.84x · 0.87x |
| best 44 finish | 4:18:16 | 4:27:10 |
| best 44 share.2:00 vs reference | 0.96x | 0.95x · 0.98x · 0.83x |
| cheapest house finish | 4:42:31 | 4:38:52 |
| cheapest house share.2:00 vs reference | 0.81x | 0.68x · 0.69x · 0.72x |
| cheapest 11 finish | 4:40:44 | 4:44:55 |
| cheapest 11 share.2:00 vs reference | 0.72x | 0.68x · 0.68x · 0.73x |
| cheapest 22 finish | 4:44:22 | 4:42:13 |
| cheapest 22 share.2:00 vs reference | 0.71x | 0.72x · 0.69x · 0.73x |
| cheapest 33 finish | 4:42:18 | 4:33:58 |
| cheapest 33 share.2:00 vs reference | 0.70x | 0.69x · 0.69x · 0.71x |
| cheapest 44 finish | 4:38:20 | 4:40:29 |
| cheapest 44 share.2:00 vs reference | 0.80x | 0.73x · 0.75x · 0.63x |
| random house finish | 4:42:28 | 4:43:36 · 4:38:46 · 4:40:29 |
| random house share.2:00 vs reference | 0.81x | 0.64x · 0.67x · 0.73x |
| random 11 finish | 4:36:34 | 4:44:28 · 4:41:56 · 4:41:35 |
| random 11 share.2:00 vs reference | 0.75x | 0.67x · 0.67x · 0.73x |
| random 22 finish | 4:44:19 | 4:39:45 · 4:37:59 · 4:36:04 |
| random 22 share.2:00 vs reference | 0.71x | 0.75x · 0.73x · 0.76x |
| random 33 finish | 4:44:27 | 4:37:27 · 4:41:49 · 4:41:09 |
| random 33 share.2:00 vs reference | 0.71x | 0.66x · 0.66x · 0.65x |
| random 44 finish | 4:47:22 | 4:37:42 · 4:36:18 · 4:39:01 |
| random 44 share.2:00 vs reference | 0.73x | 0.72x · 0.76x · 0.69x |
| saver house finish | 4:27:29 | 4:26:20 · 4:17:58 · 4:23:09 |
| saver house share.2:00 vs reference | 0.94x | 0.92x · 1.00x · 1.09x |
| saver 11 finish | 4:17:57 | 4:31:56 · 4:23:10 · 4:20:19 |
| saver 11 share.2:00 vs reference | 0.95x | 0.70x · 0.93x · 1.02x |
| saver 22 finish | 4:24:33 | 4:27:14 · 4:24:29 · 4:27:43 |
| saver 22 share.2:00 vs reference | 0.88x | 0.94x · 1.01x · 0.93x |
| saver 33 finish | 4:22:50 | 4:22:35 · 4:22:16 · 4:26:58 |
| saver 33 share.2:00 vs reference | 0.79x | 0.87x · 0.90x · 0.89x |
| saver 44 finish | 4:24:48 | 4:23:04 · 4:27:11 · 4:23:59 |
| saver 44 share.2:00 vs reference | 0.95x | 0.99x · 0.98x · 0.88x |
| rusher house finish | 4:20:32 | 4:24:42 · 4:13:23 · 4:16:53 |
| rusher house share.2:00 vs reference | 1.18x | 1.03x · 1.06x · 1.04x |
| rusher 11 finish | 4:17:40 | 4:22:53 · 4:34:55 · 4:24:47 |
| rusher 11 share.2:00 vs reference | 1.06x | 1.03x · 0.95x · 1.12x |
| rusher 22 finish | 4:21:17 | 4:19:47 · 4:31:55 · 4:21:18 |
| rusher 22 share.2:00 vs reference | 0.99x | 0.99x · 0.97x · 1.10x |
| rusher 33 finish | 4:22:42 | 4:18:28 · 4:22:53 · 4:20:59 |
| rusher 33 share.2:00 vs reference | 0.95x | 0.95x · 0.98x · 1.00x |
| rusher 44 finish | 4:21:09 | 4:27:43 · 4:23:59 · 4:23:37 |
| rusher 44 share.2:00 vs reference | 1.06x | 1.01x · 1.12x · 0.85x |
| nocrew house finish | 7:20:21 | 7:24:34 · 8:08:44 · 7:53:10 |
| nocrew house share.2:00 vs reference | 0.62x | 0.53x · 0.73x · 0.67x |
| nocrew 11 finish | 7:12:58 | 7:13:02 · 7:23:02 · 7:24:33 |
| nocrew 11 share.2:00 vs reference | 0.58x | 0.66x · 0.59x · 0.68x |
| nocrew 22 finish | 7:27:33 | 7:51:26 · 7:27:35 · 7:10:34 |
| nocrew 22 share.2:00 vs reference | 0.63x | 0.64x · 0.63x · 0.63x |
| nocrew 33 finish | 7:11:23 | 7:37:45 · 7:09:34 · 7:30:51 |
| nocrew 33 share.2:00 vs reference | 0.60x | 0.55x · 0.66x · 0.59x |
| nocrew 44 finish | 6:58:12 | 7:15:43 · 7:20:40 · 8:14:08 |
| nocrew 44 share.2:00 vs reference | 0.63x | 0.67x · 0.69x · 0.65x |
| manager house finish | not by 10:00:00 | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 |
| manager house share.2:00 vs reference | 0.35x | 0.34x · 0.33x · 0.35x |
| manager 11 finish | not by 10:00:00 | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 |
| manager 11 share.2:00 vs reference | 0.35x | 0.33x · 0.34x · 0.35x |
| manager 22 finish | not by 10:00:00 | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 |
| manager 22 share.2:00 vs reference | 0.35x | 0.36x · 0.33x · 0.37x |
| manager 33 finish | not by 10:00:00 | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 |
| manager 33 share.2:00 vs reference | 0.34x | 0.26x · 0.30x · 0.32x |
| manager 44 finish | not by 10:00:00 | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 |
| manager 44 share.2:00 vs reference | 0.33x | 0.35x · 0.37x · 0.29x |
| completionist house finish | 4:19:00 | 4:26:39 · 4:14:40 · 4:18:26 |
| completionist house share.2:00 vs reference | 1.13x | 1.00x · 1.15x · 1.14x |
| completionist 11 finish | 4:22:17 | 4:17:44 · 4:21:25 · 4:19:02 |
| completionist 11 share.2:00 vs reference | 0.98x | 1.07x · 1.00x · 1.20x |
| completionist 22 finish | 4:17:25 | 4:21:28 · 4:22:07 · 4:17:56 |
| completionist 22 share.2:00 vs reference | 1.09x | 1.04x · 1.01x · 1.14x |
| completionist 33 finish | 4:22:18 | 4:20:32 · 4:25:16 · 4:17:11 |
| completionist 33 share.2:00 vs reference | 1.00x | 1.01x · 0.97x · 1.02x |
| completionist 44 finish | 4:15:34 | 4:16:25 · 4:24:35 · 4:18:40 |
| completionist 44 share.2:00 vs reference | 1.17x | 1.16x · 1.07x · 0.95x |
