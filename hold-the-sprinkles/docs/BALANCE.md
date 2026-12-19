# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at 5:30:00 (the reference and the expert), 7:00:00 (the casual player) or 10:00:00 (the policies of the matrix), past the latest finish its band allows (D158).
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist (the completionist comes with tickets and finds, M4).
- Two of three (D237): every player whose run depends on its coin (steady, random, saver, rusher, nocrew, manager, completionist) plays draws 0, 1, 2 of its coin on every seed, and a band judged on one seed's run is met there when at least two of that seed's three runs meet it; a band read on the seeds pooled is pooled at each draw and met when at least two of the three draws' pools meet it. The players that flip no coin (expert, casual, best, cheapest) play one run, which is every draw of theirs; a finishing band sets it against each of the reference's three runs.
- Gated bands: **all met on every seed**. Reported bands are shown with their result but do not fail the run yet; the reason is given with each.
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
| share removed at 4:00 between 55% and 80% | 75.369% · 77.305% · 72.502% (3 of 3) | 78.882% · 73.477% · 74.888% (3 of 3) | 76.380% · 74.110% · 75.938% (3 of 3) | **80.651%** · 79.875% · 76.503% (2 of 3) | 73.109% · 74.260% · 77.629% (3 of 3) | met |
| the finish (the bell) between 4:15 and 5:00 | 4:22:11 · 4:21:12 · 4:26:02 (3 of 3) | 4:18:58 · 4:23:20 · 4:22:02 (3 of 3) | 4:22:13 · 4:23:48 · 4:22:18 (3 of 3) | 4:18:27 · 4:19:36 · 4:21:41 (3 of 3) | 4:24:55 · 4:23:55 · 4:20:07 (3 of 3) | met |
| player's own work at least 40% of all sprinkles removed (crew and small moments included) in every 30-minute window | 55.8% (from 23 min) · 59.7% (from 111 min) · 57.4% (from 112 min) (3 of 3) | 58.0% (from 23 min) · 57.5% (from 109 min) · 55.6% (from 26 min) (3 of 3) | 58.2% (from 26 min) · 59.1% (from 27 min) · 61.2% (from 109 min) (3 of 3) | 61.8% (from 25 min) · 58.8% (from 105 min) · 59.9% (from 108 min) (3 of 3) | 58.7% (from 27 min) · 59.9% (from 113 min) · 55.6% (from 108 min) (3 of 3) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 33 s · 32 s · 32 s (3 of 3) | 34 s · 34 s · 34 s (3 of 3) | 34 s · 35 s · 35 s (3 of 3) | 33 s · 30 s · 32 s (3 of 3) | 33 s · 33 s · 31 s (3 of 3) | met |
| median gap between purchases 90 s or less from 0:30 to 3:00 | 54 s · 51 s · 52 s (3 of 3) | 52 s · 54 s · 53 s (3 of 3) | 55 s · 53 s · 53 s (3 of 3) | 51 s · 53 s · 53 s (3 of 3) | 55 s · 55 s · 52 s (3 of 3) | met |
| median gap between purchases 120 s or less from 3:00 until the catalog is bought out | 116 s · 98 s · 110 s (3 of 3) | 118 s · 103 s · **120 s** (2 of 3) | 105 s · 118 s · 104 s (3 of 3) | 111 s · 108 s · 103 s (3 of 3) | 103 s · 93 s · 98 s (3 of 3) | met |
| longest gap between purchases until the catalog is bought out (shown; the 4-minute ceiling is held by the best-payback policy) *(reported)* | **4:04** · **4:10** · 3:52 (1 of 3) | 3:15 · 3:41 · 3:39 (3 of 3) | **4:53** · **4:11** · 3:57 (1 of 3) | 3:38 · 3:41 · **5:16** (2 of 3) | **4:53** · **4:16** · **5:50** (0 of 3) | not met on house, 22, 44 (reported) |
| the catalog bought out, the last purchase between 75% and 92% of the donut | 231 of 231 levels; the last at 4:08:34, 83.680% · 231 of 231 levels; the last at 4:06:29, 85.089% · 231 of 231 levels; the last at 4:12:35, 84.779% (3 of 3) | 231 of 231 levels; the last at 4:05:00, 83.362% · 231 of 231 levels; the last at 4:09:23, 83.524% · 231 of 231 levels; the last at 4:09:09, 85.281% (3 of 3) | 231 of 231 levels; the last at 4:09:23, 85.295% · 231 of 231 levels; the last at 4:11:19, 85.396% · 231 of 231 levels; the last at 4:10:55, 87.698% (3 of 3) | 231 of 231 levels; the last at 4:02:29, 83.428% · 231 of 231 levels; the last at 4:03:14, 83.526% · 231 of 231 levels; the last at 4:07:55, 85.609% (3 of 3) | 231 of 231 levels; the last at 4:11:23, 84.847% · 231 of 231 levels; the last at 4:10:29, 84.970% · 231 of 231 levels; the last at 4:07:39, 85.236% (3 of 3) | met |
| something new: median gap 8 minutes or less | 4:54 · 4:41 · 4:59 (3 of 3) | 4:51 · 4:50 · 5:05 (3 of 3) | 4:53 · 5:16 · 5:03 (3 of 3) | 5:10 · 5:40 · 4:52 (3 of 3) | 4:52 · 4:55 · 5:00 (3 of 3) | met |
| something new: no gap longer than 15 minutes | 13:23 · 12:15 · **15:00** (2 of 3) | 12:06 · **16:04** · 13:07 (2 of 3) | 13:00 · **15:30** · 12:13 (2 of 3) | **15:13** · 12:45 · 11:48 (2 of 3) | 13:46 · 13:27 · 11:40 (3 of 3) | met |
| a milestone at least every 15 minutes until the countdown (the shortest gap shown beside) | longest 13:23 (50% to 60%, 3:29:37 to 3:43:00); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 12:28 (300,000 to 500,000, 0:59:55 to 1:12:24); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 13:16 (50% to 60%, 3:33:57 to 3:47:12); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) | longest 12:02 (16% to 20%, 2:26:47 to 2:38:49); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:55 (16% to 20%, 2:28:15 to 2:41:10); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 13:06 (50% to 60%, 3:30:31 to 3:43:37); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) | longest 13:26 (100,000 to 200,000, 0:42:26 to 0:55:52); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:08 (50% to 60%, 3:33:32 to 3:45:41); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 12:13 (50% to 60%, 3:30:51 to 3:43:04); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) | longest 11:34 (50% to 60%, 3:27:51 to 3:39:25); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 11:44 (60% to 70%, 3:38:56 to 3:50:40); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:15 (16% to 20%, 2:26:45 to 2:38:59); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) | longest 12:01 (100,000 to 200,000, 0:42:31 to 0:54:32); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 13:27 (50% to 60%, 3:33:11 to 3:46:38); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 11:53 (100,000 to 200,000, 0:42:05 to 0:53:58); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) | met |
| no gap under 5 minutes until the countdown where a threshold was chosen for the curve (the brief's own 1-2-5 rungs and tenths may come faster) | shortest 6:04 (40% to 45%, 3:16:52 to 3:22:56) · shortest 6:09 (1,250,000 to 1,500,000, 1:36:10 to 1:42:18) · shortest 6:41 (1,250,000 to 1,500,000, 1:37:24 to 1:44:05) (3 of 3) | shortest 6:31 (1,250,000 to 1,500,000, 1:33:56 to 1:40:27) · shortest 6:35 (1,250,000 to 1,500,000, 1:34:58 to 1:41:33) · shortest 6:35 (40% to 45%, 3:16:31 to 3:23:05) (3 of 3) | shortest 6:05 (45% to 50%, 3:25:34 to 3:31:39) · shortest 6:28 (40% to 45%, 3:18:58 to 3:25:26) · shortest 6:36 (45% to 50%, 3:24:15 to 3:30:51) (3 of 3) | shortest 6:01 (1,250,000 to 1,500,000, 1:35:19 to 1:41:20) · shortest 6:27 (40% to 45%, 3:14:15 to 3:20:42) · shortest 6:32 (200,000 to 300,000, 0:53:27 to 0:59:59) (3 of 3) | shortest 6:11 (1,250,000 to 1,500,000, 1:37:16 to 1:43:27) · shortest 6:34 (45% to 50%, 3:26:37 to 3:33:11) · shortest 6:08 (1,250,000 to 1,500,000, 1:33:16 to 1:39:24) (3 of 3) | met |
| no payback under 20 s at purchase | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 94.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | met |
| median payback a minute or two at the start (first 5 minutes) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · **4:07** · 97.4 s (2 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | met |
| median payback rises smoothly by half hour (none more than a fifth below the highest before it), to no more than about 40 minutes (at most 44), on this seed alone (shown: the matrix gates the five seeds pooled, D216) *(reported)* | **0-30: 7:27; 30-60: 13:41; 60-90: 19:59; 90-120: 18:55; 120-150: 44:21; 150-180: 33:24; 180-210: 40:24; 210-240: 45:58** · **0-30: 7:34; 30-60: 12:09; 60-90: 21:26; 90-120: 19:10; 120-150: 42:35; 150-180: 36:31; 180-210: 46:56; 210-240: 48:24** · **0-30: 6:44; 30-60: 13:06; 60-90: 21:33; 90-120: 20:39; 120-150: 34:20; 150-180: 46:14; 180-210: 39:10; 210-240: 50:09** (0 of 3) | **0-30: 6:57; 30-60: 14:01; 60-90: 17:47; 90-120: 19:38; 120-150: 37:55; 150-180: 45:20; 180-210: 46:56; 210-240: 35:40** · **0-30: 8:12; 30-60: 12:39; 60-90: 20:11; 90-120: 19:00; 120-150: 45:47; 150-180: 49:31; 180-210: 34:51; 210-240: 44:50** · **0-30: 7:30; 30-60: 14:55; 60-90: 23:00; 90-120: 20:59; 120-150: 37:55; 150-180: 42:55; 180-210: 53:57; 210-240: 52:18** (0 of 3) | **0-30: 6:43; 30-60: 12:28; 60-90: 18:10; 90-120: 18:55; 120-150: 36:59; 150-180: 46:54; 180-210: 33:51; 210-240: 39:10** · **0-30: 7:11; 30-60: 15:12; 60-90: 20:12; 90-120: 19:17; 120-150: 38:04; 150-180: 39:44; 180-210: 30:54; 210-240: 41:06** · **0-30: 7:03; 30-60: 13:34; 60-90: 19:09; 90-120: 19:41; 120-150: 32:27; 150-180: 48:49; 180-210: 38:59; 210-240: 35:34** (0 of 3) | **0-30: 7:16; 30-60: 14:01; 60-90: 21:45; 90-120: 19:25; 120-150: 37:51; 150-180: 42:04; 180-210: 47:07; 210-240: 27:05** · **0-30: 6:57; 30-60: 13:21; 60-90: 22:16; 90-120: 19:18; 120-150: 38:32; 150-180: 35:22; 180-210: 43:38; 210-240: 28:50** · **0-30: 8:01; 30-60: 13:29; 60-90: 20:43; 90-120: 19:23; 120-150: 37:27; 150-180: 46:31; 180-210: 42:29; 210-240: 47:48** (0 of 3) | **0-30: 7:19; 30-60: 13:29; 60-90: 20:36; 90-120: 19:01; 120-150: 43:46; 150-180: 40:16; 180-210: 49:39; 210-240: 36:51** · **0-30: 6:38; 30-60: 11:22; 60-90: 18:32; 90-120: 17:41; 120-150: 31:09; 150-180: 44:05; 180-210: 37:31; 210-240: 49:13** · **0-30: 6:43; 30-60: 13:08; 60-90: 21:16; 90-120: 20:51; 120-150: 37:51; 150-180: 47:48; 180-210: 37:31; 210-240: 29:41** (0 of 3) | not met on house, 11, 22, 33, 44 (reported) |
| no level over 3x the median payback of its half hour | 0 of 123 · 0 of 124 · 0 of 123 (3 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | **1 of 123: crew.swarm 2 at 201:31 3.1x** · 0 of 123 · 0 of 123 (2 of 3) | 0 of 123 · **1 of 123: ride.deck 1 at 136:14 4.2x** · 0 of 123 (2 of 3) | **1 of 123: ride.deck 1 at 141:42 3.0x** · 0 of 123 · 0 of 123 (2 of 3) | met |
| levels whose worth is the player's own time (friction, the hookup) are not judged by payback; their card shows the seconds a minute they save (bought; chosen and random-fifth buys; saved at purchase) *(reported)* | 41 bought, 34 chosen, 7 random; saving 0.2 s to 4.0 s a minute, median 1.5 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 4.8 s a minute, median 1.3 s · 41 bought, 33 chosen, 8 random; saving 0.3 s to 3.9 s a minute, median 1.1 s (3 of 3) | 41 bought, 31 chosen, 10 random; saving 0.3 s to 4.6 s a minute, median 1.2 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 3.9 s a minute, median 1.3 s · 41 bought, 35 chosen, 6 random; saving 0.3 s to 3.9 s a minute, median 1.4 s (3 of 3) | 41 bought, 29 chosen, 12 random; saving 0.1 s to 3.9 s a minute, median 2.0 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.7 s a minute, median 1.5 s · 41 bought, 27 chosen, 14 random; saving 0.3 s to 4.3 s a minute, median 1.6 s (3 of 3) | 41 bought, 32 chosen, 9 random; saving 0.2 s to 4.0 s a minute, median 1.2 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.1 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.0 s to 4.0 s a minute, median 1.5 s (3 of 3) | 41 bought, 25 chosen, 16 random; saving 0.0 s to 4.7 s a minute, median 1.5 s · 41 bought, 35 chosen, 6 random; saving 0.2 s to 5.1 s a minute, median 1.4 s · 41 bought, 33 chosen, 8 random; saving 0.2 s to 5.0 s a minute, median 1.3 s (3 of 3) | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 12 bought: tweezers.speed 3 at 47:47 (random), paper.premium 1 at 50:14 (random), paper.premium 2 at 59:20 (random), tweezers.speed 4 at 60:33 (random), tweezers.speed 5 at 83:43 (random), tweezers.multi 1 at 93:27 (random), paper.premium 3 at 110:50 (random), tweezers.multi 2 at 110:50 (random), paper.premium 4 at 113:35 (random), tweezers.speed 6 at 133:17 (random), tweezers.multi 3 at 172:39 (random), paper.premium 5 at 172:39 (random) · 11 bought: tweezers.speed 3 at 36:56 (random), tweezers.speed 4 at 68:52 (random), paper.premium 1 at 71:32 (random), paper.premium 2 at 80:28 (random), tweezers.multi 1 at 98:34 (random), paper.premium 3 at 104:09 (random), tweezers.multi 2 at 106:17 (random), paper.premium 4 at 108:11 (random), tweezers.speed 5 at 108:11 (random), paper.premium 5 at 120:09 (random), tweezers.speed 6 at 181:53 (random) · 12 bought: tweezers.speed 3 at 40:55 (random), paper.premium 1 at 44:52 (random), paper.premium 2 at 55:09 (random), paper.premium 3 at 68:43 (random), tweezers.speed 4 at 81:26 (random), tweezers.multi 1 at 81:26 (random), tweezers.speed 5 at 82:03 (random), tweezers.multi 2 at 92:13 (random), paper.premium 4 at 103:51 (random), tweezers.multi 3 at 109:31 (random), paper.premium 5 at 137:04 (random), tweezers.speed 6 at 152:08 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 86:54 (random), tweezers.speed 4 at 86:54 (random), tweezers.speed 5 at 90:29 (random), paper.premium 1 at 91:42 (random), tweezers.multi 1 at 93:36 (random), tweezers.speed 6 at 103:39 (random), tweezers.multi 2 at 114:19 (random), tweezers.multi 3 at 129:04 (random), paper.premium 2 at 143:16 (random), paper.premium 3 at 151:53 (random), paper.premium 4 at 168:03 (random), paper.premium 5 at 171:38 (random) · 12 bought: tweezers.speed 3 at 37:01 (random), paper.premium 1 at 52:42 (random), paper.premium 2 at 63:21 (random), tweezers.speed 4 at 74:11 (random), tweezers.speed 5 at 78:04 (random), tweezers.multi 1 at 79:49 (random), paper.premium 3 at 83:04 (random), tweezers.multi 2 at 91:04 (random), paper.premium 4 at 103:36 (random), paper.premium 5 at 108:31 (random), tweezers.speed 6 at 109:19 (random), tweezers.multi 3 at 146:34 (random) · 12 bought: tweezers.speed 3 at 48:18 (random), paper.premium 1 at 50:05 (random), paper.premium 2 at 74:12 (random), paper.premium 3 at 85:56 (random), tweezers.speed 4 at 85:56 (random), paper.premium 4 at 111:34 (random), tweezers.speed 5 at 111:34 (random), paper.premium 5 at 115:58 (random), tweezers.speed 6 at 122:17 (random), tweezers.multi 1 at 124:22 (random), tweezers.multi 2 at 124:52 (random), tweezers.multi 3 at 139:38 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 39:31 (random), paper.premium 1 at 39:54 (random), paper.premium 2 at 60:07 (random), tweezers.speed 4 at 66:56 (random), tweezers.multi 1 at 73:25 (random), paper.premium 3 at 80:54 (random), tweezers.multi 2 at 93:06 (random), tweezers.speed 5 at 98:15 (random), tweezers.multi 3 at 102:33 (random), paper.premium 4 at 119:18 (random), paper.premium 5 at 119:51 (random), tweezers.speed 6 at 126:36 (random) · 12 bought: tweezers.speed 3 at 48:46 (random), paper.premium 1 at 53:51 (random), paper.premium 2 at 55:59 (random), tweezers.speed 4 at 74:34 (random), paper.premium 3 at 90:26 (random), paper.premium 4 at 90:56 (random), tweezers.speed 5 at 98:40 (random), tweezers.speed 6 at 99:11 (random), tweezers.multi 1 at 101:14 (random), tweezers.multi 2 at 109:37 (random), paper.premium 5 at 119:45 (random), tweezers.multi 3 at 142:54 (random) · 12 bought: tweezers.speed 3 at 38:05 (random), paper.premium 1 at 54:50 (random), paper.premium 2 at 63:15 (random), tweezers.speed 4 at 77:51 (random), paper.premium 3 at 81:48 (random), tweezers.multi 1 at 102:48 (random), tweezers.speed 5 at 116:09 (random), tweezers.multi 2 at 123:16 (random), tweezers.multi 3 at 143:50 (random), tweezers.speed 6 at 145:24 (random), paper.premium 4 at 148:38 (random), paper.premium 5 at 151:31 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 40:18 (random), paper.premium 1 at 43:24 (random), paper.premium 2 at 58:41 (random), tweezers.speed 4 at 62:30 (random), paper.premium 3 at 89:27 (random), tweezers.multi 1 at 93:16 (random), paper.premium 4 at 93:46 (random), tweezers.multi 2 at 104:30 (random), tweezers.speed 5 at 104:30 (random), tweezers.multi 3 at 112:54 (random), tweezers.speed 6 at 112:54 (random), paper.premium 5 at 119:34 (random) · 12 bought: tweezers.speed 3 at 44:47 (random), paper.premium 1 at 45:45 (random), paper.premium 2 at 55:05 (random), tweezers.speed 4 at 89:06 (random), paper.premium 3 at 93:21 (random), paper.premium 4 at 94:21 (random), paper.premium 5 at 96:46 (random), tweezers.multi 1 at 110:39 (random), tweezers.speed 5 at 148:50 (random), tweezers.multi 2 at 152:59 (random), tweezers.speed 6 at 159:11 (random), tweezers.multi 3 at 178:21 (random) · 12 bought: tweezers.speed 3 at 80:12 (random), paper.premium 1 at 81:22 (random), paper.premium 2 at 81:22 (random), tweezers.speed 4 at 83:19 (random), tweezers.multi 1 at 86:16 (random), tweezers.speed 5 at 89:08 (random), paper.premium 3 at 89:41 (random), tweezers.multi 2 at 95:27 (random), tweezers.speed 6 at 111:07 (random), paper.premium 4 at 145:55 (random), paper.premium 5 at 163:51 (random), tweezers.multi 3 at 169:03 (random) (3 of 3) | 12 bought: tweezers.speed 3 at 36:01 (random), paper.premium 1 at 47:26 (random), paper.premium 2 at 60:14 (random), paper.premium 3 at 82:32 (random), tweezers.speed 4 at 83:05 (random), tweezers.speed 5 at 96:13 (random), paper.premium 4 at 96:45 (random), tweezers.multi 1 at 96:45 (random), tweezers.multi 2 at 98:13 (random), tweezers.speed 6 at 100:26 (random), tweezers.multi 3 at 107:09 (random), paper.premium 5 at 108:03 (random) · 12 bought: tweezers.speed 3 at 48:00 (random), paper.premium 1 at 55:04 (random), paper.premium 2 at 81:58 (random), tweezers.speed 4 at 81:58 (random), tweezers.speed 5 at 82:55 (random), tweezers.multi 1 at 91:45 (random), paper.premium 3 at 91:45 (random), paper.premium 4 at 103:33 (random), tweezers.speed 6 at 108:32 (random), paper.premium 5 at 109:35 (random), tweezers.multi 2 at 116:08 (random), tweezers.multi 3 at 120:26 (random) · 12 bought: tweezers.speed 3 at 45:50 (random), tweezers.speed 4 at 78:49 (random), paper.premium 1 at 81:34 (random), paper.premium 2 at 83:37 (random), paper.premium 3 at 83:37 (random), tweezers.speed 5 at 84:58 (random), paper.premium 4 at 98:20 (random), tweezers.speed 6 at 103:41 (random), tweezers.multi 1 at 105:12 (random), tweezers.multi 2 at 106:22 (random), tweezers.multi 3 at 107:28 (random), paper.premium 5 at 111:59 (random) (3 of 3) | met |
| a new tool opens about 1.5 times ahead of the tool in use: its work rate as it opens against the old tool's with the levels owned then (the fan: with the Glazier against the Glazier alone), at least 1.35 | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x (3 of 3) | met |
| never behind it in play: what the new tool takes a second at work in the 5 minutes after the minute it opens in, against the old tool in the 5 before, at least 1 (each at work 30 s or more) | brush 3.21x, scraper 1.83x, vac 1.85x, Glazier 1.88x, fan with the Glazier 1.71x · brush 3.24x, scraper 1.96x, vac 1.98x, Glazier 1.52x, fan with the Glazier 1.59x · brush 3.15x, scraper 2.14x, vac 1.84x, Glazier 1.42x, fan with the Glazier 2.03x (3 of 3) | brush 3.23x, scraper 2.02x, vac 1.54x, Glazier 1.62x, fan with the Glazier 2.19x · brush 3.31x, scraper 2.04x, vac 1.28x, Glazier 1.61x, fan with the Glazier 1.87x · brush 3.17x, scraper 1.58x, vac 1.32x, Glazier 1.36x, fan with the Glazier 1.62x (3 of 3) | brush 3.27x, scraper 1.92x, vac 1.46x, Glazier 1.43x, fan with the Glazier 2.16x · brush 3.14x, scraper 2.07x, vac 1.47x, Glazier 1.60x, fan with the Glazier 1.90x · brush 3.12x, scraper 2.20x, vac 1.77x, Glazier 1.59x, fan with the Glazier 1.78x (3 of 3) | brush 3.19x, scraper 1.95x, vac 1.39x, Glazier 1.60x, fan with the Glazier 1.90x · brush 3.28x, scraper 1.90x, vac 1.51x, Glazier 1.34x, fan with the Glazier 1.99x · brush 3.35x, scraper 2.20x, vac 1.63x, Glazier 1.57x, fan with the Glazier 2.06x (3 of 3) | brush 3.27x, scraper 1.83x, vac 1.46x, Glazier 1.44x, fan with the Glazier 1.96x · brush 3.22x, scraper 1.80x, vac 1.92x, Glazier 1.46x, fan with the Glazier 2.25x · brush 3.11x, scraper 1.78x, vac 1.46x, Glazier 1.42x, fan with the Glazier 2.44x (3 of 3) | met |
| the player's own removal a second of the shift, 5 minutes from two minutes after an opening against the 5 before, at least 1.35 (D36's reading: those minutes hold the shopping, the map and the first trips as well, and chance moves it by a fifth either way) *(reported)* | **brush 3.88x, scraper 1.29x, vac 1.96x, Glazier 1.76x, fan with the Glazier 0.97x** · **brush 3.97x, scraper 1.76x, vac 2.30x, Glazier 1.76x, fan with the Glazier 1.14x** · **brush 4.60x, scraper 1.68x, vac 2.08x, Glazier 1.68x, fan with the Glazier 1.22x** (0 of 3) | **brush 3.93x, scraper 1.77x, vac 1.65x, Glazier 1.48x, fan with the Glazier 1.24x** · **brush 4.78x, scraper 1.58x, vac 1.30x, Glazier 2.64x, fan with the Glazier 1.79x** · **brush 3.95x, scraper 1.25x, vac 1.48x, Glazier 1.55x, fan with the Glazier 1.17x** (0 of 3) | brush 3.93x, scraper 1.56x, vac 1.49x, Glazier 1.50x, fan with the Glazier 1.66x · **brush 4.36x, scraper 1.98x, vac 1.55x, Glazier 1.51x, fan with the Glazier 1.28x** · **brush 3.92x, scraper 1.83x, vac 1.77x, Glazier 1.49x, fan with the Glazier 1.26x** (1 of 3) | **brush 4.11x, scraper 1.82x, vac 1.44x, Glazier 1.33x, fan with the Glazier 1.52x** · **brush 3.91x, scraper 1.76x, vac 1.68x, Glazier 1.69x, fan with the Glazier 1.32x** · brush 4.41x, scraper 1.76x, vac 1.51x, Glazier 1.96x, fan with the Glazier 1.43x (1 of 3) | **brush 4.03x, scraper 1.48x, vac 0.91x, Glazier 1.15x, fan with the Glazier 1.32x** · brush 3.95x, scraper 1.47x, vac 2.05x, Glazier 1.71x, fan with the Glazier 1.65x · brush 3.91x, scraper 1.37x, vac 1.74x, Glazier 2.03x, fan with the Glazier 1.86x (2 of 3) | not met on house, 11, 22, 33 (reported) |
| removal rate rises from each ten-minute window to the next until Last Call, on this seed alone (shown: the matrix gates the five seeds pooled, D228) *(reported)* | **5 < 21 < 52 < 72 < 129 < 217 < 278 < 380 < 536 < 589 < 746 < 1054 < 1287 < 1302 < 1881 < 1962 < 2489 < 2928 < 2844 < 3641 < 3927 < 3674 < 4497 < 4951 < 5587 < 6855 /s** · **5 < 21 < 52 < 67 < 140 < 218 < 272 < 385 < 557 < 621 < 752 < 933 < 1234 < 1196 < 1745 < 1962 < 2621 < 2769 < 3090 < 3406 < 3922 < 4151 < 4783 < 5575 < 6564 /s** · **5 < 21 < 50 < 69 < 131 < 192 < 269 < 458 < 510 < 545 < 696 < 904 < 1162 < 1235 < 1705 < 1821 < 2166 < 2955 < 3041 < 3051 < 3867 < 3317 < 4422 < 5370 < 5273 < 6808 /s** (0 of 3) | **5 < 22 < 53 < 70 < 140 < 211 < 327 < 491 < 589 < 554 < 745 < 952 < 1297 < 1581 < 1861 < 1840 < 2468 < 3160 < 3100 < 3424 < 3784 < 4418 < 4715 < 5496 < 6396 /s** · **5 < 23 < 52 < 76 < 129 < 205 < 307 < 438 < 571 < 592 < 773 < 1007 < 1321 < 1277 < 1899 < 1603 < 2420 < 2598 < 2726 < 3285 < 3882 < 3650 < 4797 < 4836 < 5706 < 7286 /s** · **5 < 22 < 52 < 73 < 118 < 207 < 328 < 483 < 489 < 587 < 656 < 876 < 1098 < 1478 < 1990 < 2079 < 2651 < 2926 < 2653 < 3657 < 3522 < 3873 < 4357 < 5034 < 6108 < 6676 /s** (0 of 3) | **5 < 22 < 49 < 68 < 109 < 193 < 259 < 426 < 541 < 553 < 709 < 906 < 1146 < 1306 < 1807 < 2057 < 2484 < 2638 < 2995 < 3373 < 3823 < 4142 < 4395 < 5989 < 4906 < 6873 /s** · **5 < 20 < 47 < 70 < 125 < 197 < 292 < 457 < 561 < 589 < 669 < 959 < 1140 < 1353 < 1834 < 1888 < 2375 < 2972 < 2490 < 3159 < 3950 < 3494 < 4744 < 5413 < 5237 < 7182 /s** · **5 < 22 < 47 < 68 < 127 < 218 < 283 < 382 < 511 < 565 < 696 < 859 < 1286 < 1479 < 1790 < 1938 < 2484 < 2737 < 3011 < 3305 < 4108 < 4010 < 4561 < 5271 < 5720 < 6097 /s** (0 of 3) | **5 < 24 < 51 < 69 < 128 < 229 < 321 < 459 < 504 < 601 < 882 < 1178 < 1297 < 1671 < 1778 < 2056 < 2530 < 2985 < 2931 < 3783 < 3689 < 4513 < 4918 < 5625 < 6845 /s** · **5 < 25 < 49 < 72 < 136 < 231 < 307 < 501 < 585 < 613 < 848 < 1082 < 1239 < 1558 < 1694 < 2205 < 2838 < 2739 < 3137 < 3498 < 3669 < 4732 < 4631 < 5429 < 5679 /s** · **5 < 20 < 54 < 69 < 133 < 220 < 309 < 460 < 532 < 584 < 826 < 1084 < 1237 < 1380 < 2118 < 1651 < 2813 < 3013 < 2751 < 3540 < 3297 < 4293 < 4112 < 5556 < 6578 < 5402 /s** (0 of 3) | **5 < 22 < 48 < 65 < 120 < 199 < 300 < 377 < 539 < 589 < 698 < 896 < 1088 < 1360 < 1717 < 1785 < 2134 < 2422 < 3102 < 3057 < 4037 < 4069 < 4689 < 4963 < 5162 < 7110 /s** · **5 < 22 < 47 < 66 < 117 < 202 < 286 < 367 < 524 < 501 < 706 < 886 < 1076 < 1461 < 1744 < 1785 < 2510 < 2606 < 2857 < 3520 < 3656 < 3509 < 4619 < 5810 < 5315 < 6563 /s** · 5 < 22 < 48 < 70 < 125 < 189 < 326 < 491 < 604 < 679 < 800 < 1082 < 1100 < 1374 < 1892 < 1923 < 2660 < 2811 < 2902 < 3185 < 4026 < 4236 < 4478 < 5620 < 5701 /s (1 of 3) | not met on house, 11, 22, 33, 44 (reported) |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 36 by 262:11, one every 6:39; 40 done · 36 by 261:12, one every 6:37; 40 done · 36 by 266:02, one every 6:44; 40 done (3 of 3) | 36 by 258:58, one every 6:34; 40 done · 36 by 263:20, one every 6:43; 40 done · 36 by 262:02, one every 6:40; 40 done (3 of 3) | 36 by 262:13, one every 6:39; 40 done · 36 by 263:48, one every 6:42; 40 done · 36 by 262:18, one every 6:39; 39 done (3 of 3) | 36 by 258:27, one every 6:30; 40 done · 36 by 259:36, one every 6:31; 40 done · 36 by 261:41, one every 6:37; 40 done (3 of 3) | 36 by 264:55, one every 6:43; 40 done · 36 by 263:55, one every 6:42; 40 done · 36 by 260:07, one every 6:36; 40 done (3 of 3) | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run) | 23 by 262:11, one every 11:24 · 23 by 261:12, one every 11:21 · 24 by 266:02, one every 11:05 (3 of 3) | 25 by 258:58, one every 10:22 · 24 by 263:20, one every 10:58 · 24 by 262:02, one every 10:55 (3 of 3) | 24 by 262:13, one every 10:56 · 24 by 263:48, one every 11:00 · 24 by 262:18, one every 10:56 (3 of 3) | 22 by 258:27, one every 11:45 · 23 by 259:36, one every 11:17 · 23 by 261:41, one every 11:23 (3 of 3) | 24 by 264:55, one every 11:02 · 23 by 263:55, one every 11:28 · 23 by 260:07, one every 11:19 (3 of 3) | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 9:15 · longest gap 8:36 · longest gap 8:11 (3 of 3) | longest gap 7:15 · longest gap 7:56 · longest gap 8:19 (3 of 3) | longest gap 8:16 · longest gap 9:03 · longest gap 9:46 (3 of 3) | longest gap 9:08 · longest gap 10:06 · longest gap 9:29 (3 of 3) | longest gap 11:35 · longest gap 8:31 · longest gap 8:31 (3 of 3) | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 10:26 · longest gap 10:28 · longest gap 13:16 (3 of 3) | longest gap 11:57 · longest gap 11:47 · longest gap 13:06 (3 of 3) | longest gap 12:23 · longest gap 12:08 · longest gap 12:13 (3 of 3) | longest gap 11:34 · longest gap 11:12 · longest gap 11:40 (3 of 3) | longest gap 11:42 · longest gap 10:04 · longest gap 11:32 (3 of 3) | met |
| the reference earns about two thirds to three quarters of a complete run's 228 stars (over the whole run) | 159 by 262:11 (70%); 16 perks taken · 159 by 261:12 (70%); 16 perks taken · 161 by 266:02 (71%); 16 perks taken (3 of 3) | 164 by 258:58 (72%); 16 perks taken · 161 by 263:20 (71%); 16 perks taken · 161 by 262:02 (71%); 16 perks taken (3 of 3) | 162 by 262:13 (71%); 16 perks taken · 169 by 263:48 (74%); 17 perks taken · 161 by 262:18 (71%); 16 perks taken (3 of 3) | 157 by 258:27 (69%); 16 perks taken · 167 by 259:36 (73%); 17 perks taken · 159 by 261:41 (70%); 16 perks taken (3 of 3) | 161 by 264:55 (71%); 16 perks taken · 159 by 263:55 (70%); 16 perks taken · 160 by 260:07 (70%); 16 perks taken (3 of 3) | met |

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
| 3:00-3:30 | 40:24 (8) | **46:56 (10)** | **33:51 (8)** | **47:07 (10)** | **49:39 (7)** | 43:29 (43) |
| 3:30-4:00 | **45:58 (12)** | **35:40 (13)** | 39:10 (14) | **27:05 (16)** | **36:51 (12)** | 37:20 (67) |

Draw 1:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 7:34 (24) | 8:12 (25) | 7:11 (25) | 6:57 (24) | 6:38 (24) | 7:12 (122) |
| 0:30-1:00 | 12:09 (22) | 12:39 (21) | 15:12 (21) | 13:21 (22) | 11:22 (22) | 12:59 (108) |
| 1:00-1:30 | 21:26 (11) | 20:11 (10) | 20:12 (10) | 22:16 (10) | 18:32 (11) | 21:04 (52) |
| 1:30-2:00 | 19:10 (14) | 19:00 (15) | 19:17 (14) | 19:18 (15) | 17:41 (12) | 19:00 (70) |
| 2:00-2:30 | 42:35 (9) | **45:47 (11)** | 38:04 (12) | 38:32 (11) | 31:09 (12) | 38:54 (55) |
| 2:30-3:00 | 36:31 (14) | **49:31 (11)** | 39:44 (12) | 35:22 (12) | **44:05 (11)** | 40:02 (60) |
| 3:00-3:30 | **46:56 (9)** | **34:51 (8)** | **30:54 (8)** | 43:38 (11) | 37:31 (9) | 37:44 (45) |
| 3:30-4:00 | **48:24 (15)** | **44:50 (13)** | 41:06 (11) | **28:50 (13)** | **49:13 (12)** | 41:33 (64) |

Draw 2:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 6:44 (23) | 7:30 (25) | 7:03 (24) | 8:01 (25) | 6:43 (26) | 7:12 (123) |
| 0:30-1:00 | 13:06 (23) | 14:55 (21) | 13:34 (22) | 13:29 (21) | 13:08 (20) | 13:29 (107) |
| 1:00-1:30 | 21:33 (11) | 23:00 (11) | 19:09 (11) | 20:43 (10) | 21:16 (10) | 21:01 (53) |
| 1:30-2:00 | 20:39 (13) | 20:59 (14) | 19:41 (14) | 19:23 (15) | 20:51 (16) | 20:33 (72) |
| 2:00-2:30 | 34:20 (11) | 37:55 (11) | 32:27 (11) | 37:27 (12) | 37:51 (11) | 35:19 (56) |
| 2:30-3:00 | **46:14 (13)** | 42:55 (12) | **48:49 (12)** | **46:31 (11)** | **47:48 (11)** | **46:14 (59)** |
| 3:00-3:30 | 39:10 (7) | **53:57 (9)** | **38:59 (7)** | 42:29 (9) | **37:31 (8)** | 43:12 (40) |
| 3:30-4:00 | **50:09 (12)** | **52:18 (11)** | **35:34 (13)** | **47:48 (11)** | **29:41 (14)** | 40:50 (61) |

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
| 3:00-3:10 | **2844** | **3100** | 2995 | **2931** | 3102 | 2994 |
| 3:10-3:20 | 3641 | 3424 | 3373 | 3783 | **3057** | 3456 |
| 3:20-3:30 | 3927 | 3784 | 3823 | **3689** | 4037 | 3852 |
| 3:30-3:40 | **3674** | 4418 | 4142 | 4513 | 4069 | 4163 |
| 3:40-3:50 | 4497 | 4715 | 4395 | 4918 | 4689 | 4643 |
| 3:50-4:00 | 4951 | 5496 | 5989 | 5625 | 4963 | 5405 |
| 4:00-4:10 | 5587 | 6396 | **4906** | 6845 | 5162 | 5779 |
| 4:10-4:20 | 6855 | - | 6873 | - | 7110 | - |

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
| 3:00-3:10 | 3090 | 2726 | **2490** | 3137 | 2857 | 2860 |
| 3:10-3:20 | 3406 | 3285 | 3159 | 3498 | 3520 | 3374 |
| 3:20-3:30 | 3922 | 3882 | 3950 | 3669 | 3656 | 3816 |
| 3:30-3:40 | 4151 | **3650** | **3494** | 4732 | **3509** | 3907 |
| 3:40-3:50 | 4783 | 4797 | 4744 | **4631** | 4619 | 4715 |
| 3:50-4:00 | 5575 | 4836 | 5413 | 5429 | 5810 | 5413 |
| 4:00-4:10 | 6564 | 5706 | **5237** | 5679 | **5315** | 5700 |
| 4:10-4:20 | - | 7286 | 7182 | - | 6563 | - |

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
| 3:00-3:10 | 3041 | **2653** | 3011 | **2751** | 2902 | **2872** |
| 3:10-3:20 | 3051 | 3657 | 3305 | 3540 | 3185 | 3347 |
| 3:20-3:30 | 3867 | **3522** | 4108 | **3297** | 4026 | 3764 |
| 3:30-3:40 | **3317** | 3873 | **4010** | 4293 | 4236 | 3946 |
| 3:40-3:50 | 4422 | 4357 | 4561 | **4112** | 4478 | 4386 |
| 3:50-4:00 | 5370 | 5034 | 5271 | 5556 | 5620 | 5370 |
| 4:00-4:10 | **5273** | 6108 | 5720 | 6578 | 5701 | 5876 |
| 4:10-4:20 | 6808 | 6676 | 6097 | **5402** | - | - |

## All three model players

| Model | Seed | Draw | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 0 | 3:03 | 2:33 | 19:16 | 21:31 | 39:15 | 21 / 50 | 0.149% | 0.947% | 30.4% | 4:20:41 | 4:22:11 | 55.8% |
| steady | house | 1 | 3:17 | 2:41 | 19:19 | 21:38 | 38:26 | 21 / 50 | 0.148% | 0.959% | 29.7% | 4:19:40 | 4:21:12 | 59.7% |
| steady | house | 2 | 2:58 | 2:30 | 18:58 | 21:50 | 38:34 | 20 / 49 | 0.145% | 0.893% | 28.4% | 4:24:43 | 4:26:02 | 57.4% |
| steady | 11 | 0 | 3:03 | 2:33 | 18:54 | 20:59 | 37:57 | 21 / 51 | 0.152% | 0.958% | 31.3% | 4:17:44 | 4:18:58 | 58.0% |
| steady | 11 | 1 | 2:58 | 2:30 | 18:45 | 20:23 | 35:32 | 21 / 50 | 0.154% | 0.937% | 29.2% | 4:22:04 | 4:23:20 | 57.5% |
| steady | 11 | 2 | 3:03 | 2:33 | 18:59 | 20:50 | 38:44 | 20 / 50 | 0.150% | 0.909% | 30.8% | 4:20:47 | 4:22:02 | 55.6% |
| steady | 22 | 0 | 3:03 | 2:33 | 18:55 | 21:26 | 38:07 | 20 / 49 | 0.144% | 0.848% | 29.2% | 4:21:10 | 4:22:13 | 58.2% |
| steady | 22 | 1 | 2:56 | 2:35 | 18:40 | 21:45 | 39:24 | 20 / 50 | 0.137% | 0.885% | 29.7% | 4:22:23 | 4:23:48 | 59.1% |
| steady | 22 | 2 | 3:03 | 2:33 | 19:17 | 21:25 | 40:06 | 20 / 50 | 0.142% | 0.931% | 29.6% | 4:20:57 | 4:22:18 | 61.2% |
| steady | 33 | 0 | 3:17 | 2:42 | 19:13 | 20:23 | 37:31 | 20 / 50 | 0.153% | 0.966% | 32.0% | 4:17:03 | 4:18:27 | 61.8% |
| steady | 33 | 1 | 3:03 | 2:34 | 18:25 | 20:26 | 37:24 | 21 / 50 | 0.151% | 0.989% | 31.9% | 4:18:28 | 4:19:36 | 58.8% |
| steady | 33 | 2 | 2:55 | 2:35 | 19:32 | 20:48 | 38:01 | 20 / 50 | 0.149% | 0.956% | 31.5% | 4:20:20 | 4:21:41 | 59.9% |
| steady | 44 | 0 | 3:03 | 2:33 | 18:59 | 20:58 | 38:08 | 20 / 50 | 0.143% | 0.876% | 27.4% | 4:23:51 | 4:24:55 | 58.7% |
| steady | 44 | 1 | 3:03 | 2:33 | 18:37 | 20:19 | 39:51 | 20 / 50 | 0.142% | 0.877% | 28.5% | 4:22:39 | 4:23:55 | 59.9% |
| steady | 44 | 2 | 3:03 | 2:33 | 18:43 | 20:28 | 38:14 | 20 / 51 | 0.143% | 0.875% | 30.9% | 4:18:33 | 4:20:07 | 55.6% |
| expert | house | one run | 1:58 | 1:41 | 10:58 | 14:52 | 32:19 | 27 / 59 | 0.305% | 2.180% | 65.9% | 3:24:11 | 3:25:29 | 57.5% |
| expert | 11 | one run | 1:58 | 1:41 | 10:48 | 15:26 | 33:46 | 26 / 56 | 0.282% | 2.205% | 67.3% | 3:23:25 | 3:24:33 | 58.2% |
| expert | 22 | one run | 1:58 | 1:42 | 11:00 | 15:34 | 32:59 | 27 / 57 | 0.296% | 2.345% | 63.8% | 3:26:29 | 3:27:53 | 59.4% |
| expert | 33 | one run | 1:58 | 1:42 | 11:06 | 15:27 | 32:28 | 27 / 59 | 0.308% | 2.253% | 61.2% | 3:27:52 | 3:29:12 | 61.4% |
| expert | 44 | one run | 1:58 | 1:42 | 10:58 | 15:45 | 34:06 | 26 / 57 | 0.273% | 2.252% | 63.9% | 3:26:11 | 3:27:38 | 60.9% |
| casual | house | one run | 11:43 | 4:39 | 40:12 | 42:53 | 57:28 | 12 / 34 | 0.032% | 0.248% | 7.0% | 6:15:45 | 6:18:01 | 38.3% |
| casual | 11 | one run | 11:40 | 4:39 | 38:52 | 41:35 | 56:49 | 12 / 34 | 0.032% | 0.260% | 7.5% | 6:11:44 | 6:14:41 | 37.5% |
| casual | 22 | one run | 11:41 | 4:39 | 39:57 | 42:58 | 57:32 | 12 / 34 | 0.032% | 0.246% | 6.8% | 6:15:59 | 6:19:35 | 34.3% |
| casual | 33 | one run | 11:43 | 4:40 | 39:25 | 42:00 | 56:50 | 12 / 36 | 0.037% | 0.262% | 7.0% | 6:15:42 | 6:18:50 | 38.3% |
| casual | 44 | one run | 11:43 | 4:39 | 40:33 | 43:14 | 57:40 | 12 / 34 | 0.031% | 0.242% | 7.1% | 6:14:18 | 6:17:44 | 36.2% |

## Policy matrix

Every player against the reference player on the same seed and draw (a player that flips no coin has one run, set against each of the reference's three): the median of the seeds' runs, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time. The band is judged seed by seed, two of three (D237: the next table).

| Player | Finish | Against the reference's finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Band | Result |
|---|---|---|---|---|---|---|---|---|
| Fast expert | 3:27:38 (3:24:33 to 3:29:12) | 0.79x (0.77x to 0.81x) | 18.11% (17.01% to 19.37%) | 2.38x (2.00x to 2.68x) | 0.76x (0.73x to 0.78x) | 0.74x (0.72x to 0.78x) | finishes in no less than 3:15 and no less than 75% of the reference time | met |
| Casual | 6:18:01 (6:14:41 to 6:19:35) | 1.45x (1.42x to 1.47x) | 2.11% (2.09% to 2.24%) | 0.28x (0.25x to 0.30x) | 1.54x (1.50x to 1.56x) | 1.53x (1.50x to 1.59x) | finishes within 6:30 | met |
| Best payback | 4:22:59 (4:20:27 to 4:25:07) | 1.00x (0.98x to 1.02x) | 7.18% (7.00% to 7.72%) | 0.95x (0.83x to 1.05x) | 1.01x (0.99x to 1.02x) | 1.02x (0.99x to 1.06x) | finishes within twice the reference time | met |
| Cheapest first | 4:39:07 (4:30:40 to 4:41:07) | 1.06x (1.03x to 1.08x) | 5.37% (5.27% to 5.85%) | 0.69x (0.63x to 0.75x) | 1.06x (1.05x to 1.09x) | 1.12x (1.10x to 1.16x) | finishes within twice the reference time | met |
| Random purchases | 4:39:09 (4:33:40 to 4:50:34) | 1.07x (1.04x to 1.11x) | 5.43% (5.02% to 5.82%) | 0.69x (0.64x to 0.76x) | 1.08x (1.03x to 1.15x) | 1.13x (1.09x to 1.15x) | finishes within twice the reference time | met |
| Saver (hoards for the next tool) | 4:23:20 (4:18:36 to 4:31:07) | 1.01x (0.98x to 1.05x) | 7.42% (5.55% to 8.00%) | 0.93x (0.70x to 1.09x) | 1.03x (0.97x to 1.08x) | 1.02x (0.98x to 1.09x) | finishes within twice the reference time | met |
| Far-zone rusher | 4:20:41 (4:16:12 to 4:29:59) | 0.99x (0.97x to 1.02x) | 7.98% (7.19% to 8.33%) | 1.01x (0.85x to 1.12x) | 0.96x (0.94x to 1.00x) | 1.00x (0.96x to 1.05x) | finishes within twice the reference time | met |
| No crew | 7:39:15 (7:03:31 to 8:21:57) | 1.76x (1.61x to 1.90x) | 4.89% (4.13% to 5.65%) | 0.65x (0.53x to 0.73x) | 1.09x (1.04x to 1.14x) | 1.15x (1.11x to 1.22x) | finishes within twice the reference time | met |
| Crew manager (no hand tools after 1:00) | -; 15 cut off at 10:00:00 | - | 2.59% (2.22% to 2.68%) | 0.34x (0.26x to 0.37x) | 1.02x (0.99x to 1.22x) | 1.70x (1.59x to 1.89x) | takes at least twice as long as the reference | met |
| Completionist (every ticket and find) | 4:18:11 (4:14:16 to 4:24:24) | 0.99x (0.96x to 1.01x) | 8.27% (7.60% to 8.92%) | 1.04x (0.95x to 1.20x) | 0.99x (0.96x to 1.02x) | 0.99x (0.95x to 1.02x) | finishes within twice the reference time | met |

Each finishing band seed by seed: the player's finish against the reference's of the same draw, draws 0, 1 and 2 in order (the expert's bell and its ratio, the casual player's bell, the others' ratio); a run that missed is in bold, and the band is met on a seed when two or three of its runs meet it (D237).

| Player | Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | finishes in no less than 3:15 and no less than 75% of the reference time | 3:25:29, 0.78x · 3:25:29, 0.79x · 3:25:29, 0.77x (3 of 3) | 3:24:33, 0.79x · 3:24:33, 0.78x · 3:24:33, 0.78x (3 of 3) | 3:27:53, 0.79x · 3:27:53, 0.79x · 3:27:53, 0.79x (3 of 3) | 3:29:12, 0.81x · 3:29:12, 0.81x · 3:29:12, 0.80x (3 of 3) | 3:27:38, 0.78x · 3:27:38, 0.79x · 3:27:38, 0.80x (3 of 3) | met |
| Casual | finishes within 6:30 | 6:18:01 · 6:18:01 · 6:18:01 (3 of 3) | 6:14:41 · 6:14:41 · 6:14:41 (3 of 3) | 6:19:35 · 6:19:35 · 6:19:35 (3 of 3) | 6:18:50 · 6:18:50 · 6:18:50 (3 of 3) | 6:17:44 · 6:17:44 · 6:17:44 (3 of 3) | met |
| Best payback | finishes within twice the reference time | 0.99x · 1.00x · 0.98x (3 of 3) | 1.02x · 1.00x · 1.01x (3 of 3) | 1.00x · 1.00x · 1.00x (3 of 3) | 1.01x · 1.01x · 1.00x (3 of 3) | 1.00x · 1.00x · 1.02x (3 of 3) | met |
| Cheapest first | finishes within twice the reference time | 1.05x · 1.06x · 1.04x (3 of 3) | 1.08x · 1.07x · 1.07x (3 of 3) | 1.07x · 1.07x · 1.07x (3 of 3) | 1.05x · 1.04x · 1.03x (3 of 3) | 1.05x · 1.06x · 1.07x (3 of 3) | met |
| Random purchases | finishes within twice the reference time | 1.07x · 1.07x · 1.04x (3 of 3) | 1.09x · 1.06x · 1.07x (3 of 3) | 1.11x · 1.04x · 1.04x (3 of 3) | 1.07x · 1.08x · 1.08x (3 of 3) | 1.05x · 1.04x · 1.05x (3 of 3) | met |
| Saver (hoards for the next tool) | finishes within twice the reference time | 1.00x · 0.99x · 0.98x (3 of 3) | 1.05x · 1.00x · 0.99x (3 of 3) | 1.01x · 0.99x · 1.02x (3 of 3) | 1.01x · 1.01x · 1.01x (3 of 3) | 1.00x · 1.01x · 1.01x (3 of 3) | met |
| Far-zone rusher | finishes within twice the reference time | 0.99x · 0.98x · 0.97x (3 of 3) | 1.01x · 1.00x · 0.98x (3 of 3) | 0.99x · 1.02x · 1.01x (3 of 3) | 1.00x · 0.99x · 0.99x (3 of 3) | 0.99x · 0.99x · 1.01x (3 of 3) | met |
| No crew | finishes within twice the reference time | 1.76x · 1.81x · 1.89x (3 of 3) | 1.64x · 1.80x · 1.65x (3 of 3) | 1.69x · 1.61x · 1.90x (3 of 3) | 1.85x · 1.63x · 1.78x (3 of 3) | 1.70x · 1.68x · 1.77x (3 of 3) | met |
| Crew manager (no hand tools after 1:00) | takes at least twice as long as the reference | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | met |
| Completionist (every ticket and find) | finishes within twice the reference time | 1.01x · 0.97x · 0.97x (3 of 3) | 0.99x · 0.99x · 0.98x (3 of 3) | 0.99x · 1.00x · 0.98x (3 of 3) | 1.00x · 1.00x · 0.98x (3 of 3) | 0.96x · 0.99x · 0.99x (3 of 3) | met |

Every catalog level is bought by the best-payback policy before 95% of the donut: **met on every seed**.

No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): **met on every seed** (house 3:31, 11 3:17, 22 3:39, 33 3:45, 44 3:15).

## Milestone spacing, every player

Until the countdown: the longest gap between milestones (the brief: at most 15 minutes) and, after the slash, the shortest where a threshold was chosen for the curve (at least 5; the brief's own 1-2-5 rungs and tenths may come faster). Gated for the reference (its table above, two of three: D237), shown for the other players; a player that flips a coin shows its draws 0, 1 and 2 in order; bold is out of the band (D199).

| Player | house | 11 | 22 | 33 | 44 |
|---|---|---|---|---|---|
| Steady active (the reference) (gated) | 13:23 / 6:04 · 12:28 / 6:09 · 13:16 / 6:41 | 12:02 / 6:31 · 12:55 / 6:35 · 13:06 / 6:35 | 13:26 / 6:05 · 12:08 / 6:28 · 12:13 / 6:36 | 11:34 / 6:01 · 11:44 / 6:27 · 12:15 / 6:32 | 12:01 / 6:11 · 13:27 / 6:34 · 11:53 / 6:08 |
| Fast expert | 10:19 / **3:58** | 10:38 / **3:59** | 9:46 / **3:51** | 10:45 / **4:38** | 10:06 / **4:21** |
| Casual | **18:55** / 8:53 | **18:16** / 8:30 | **18:42** / 8:52 | **18:41** / 8:43 | **18:41** / 8:27 |
| Best payback | 11:30 / 6:28 | 11:54 / 6:15 | 13:41 / 6:12 | 12:27 / 6:46 | 13:49 / 5:57 |
| Cheapest first | 14:18 / 6:10 | 14:52 / 6:50 | 14:16 / 6:40 | 13:19 / 6:34 | 14:27 / 6:34 |
| Random purchases | 13:37 / 6:15 · 13:05 / 6:33 · 14:24 / 6:43 | 14:47 / 6:34 · 13:36 / 5:58 · 13:36 / 6:05 | 13:55 / 6:33 · 13:37 / 5:56 · 12:51 / 6:02 | 14:24 / 6:34 · 13:09 / 6:51 · 13:41 / 6:41 | 14:10 / 6:10 · 14:07 / 6:36 · 14:25 / 6:07 |
| Saver (hoards for the next tool) | 11:49 / 6:05 · 11:58 / 6:24 · 12:47 / 6:25 | **19:54** / 6:24 · 12:19 / 5:59 · 12:16 / 6:22 | 13:55 / 6:10 · 12:15 / 6:35 · 11:50 / 6:36 | 11:39 / 6:22 · 11:49 / 6:19 · 11:23 / 6:07 | 12:27 / 6:16 · 12:08 / 6:30 · 11:45 / 6:20 |
| Far-zone rusher | 11:22 / 6:06 · 11:38 / 5:36 · 11:55 / 5:59 | 12:11 / 6:21 · 12:06 / 6:22 · 11:36 / 5:50 | 11:36 / 6:10 · 12:21 / 5:20 · 11:58 / 6:43 | 11:47 / 5:44 · 13:04 / 6:03 · 12:11 / 6:05 | 12:14 / 6:32 · 11:45 / 6:23 · 12:31 / 6:11 |
| No crew | **44:47** / 8:09 · **37:03** / 7:21 · **47:10** / 8:17 | **42:03** / 6:45 · **47:22** / 8:19 · **42:32** / 6:49 | **35:31** / 7:39 · **42:43** / 7:54 · **45:46** / 8:20 | **49:57** / 7:57 · **44:50** / 7:26 · **48:23** / 8:04 | **41:53** / 7:13 · **36:41** / 7:28 · **45:05** / 7:34 |
| Crew manager (no hand tools after 1:00) | **65:58** / 7:08 · **64:13** / 10:36 · **60:02** / 9:59 | **56:12** / 10:56 · **64:01** / 9:39 · **68:41** / 8:11 | **64:43** / 8:34 · **63:25** / 9:45 · **61:04** / 8:48 | **62:19** / 14:24 · **58:34** / 8:42 · **62:08** / 7:08 | **62:19** / 11:21 · **65:47** / 11:05 · **62:32** / 12:05 |
| Completionist (every ticket and find) | 13:02 / 6:52 · 12:21 / 6:05 · 11:05 / 6:24 | 12:04 / 6:07 · 12:24 / 6:22 · 13:04 / 5:46 | 11:55 / 6:00 · 13:46 / 6:11 · 11:47 / 6:27 | 13:15 / 6:05 · 12:08 / 6:07 · 11:22 / 6:01 | 11:40 / 6:30 · 12:26 / 6:18 · 12:12 / 6:04 |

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
| 11 | 258:58, 263:20, 262:02, 256:13 | 248:20, 248:36, 253:58, 246:27 | 260:08 | 249:20 | -4.1% | 2:15 | 1.64x · 1.63x · 1.59x (3 of 3) |
| 22 | 262:13, 263:48, 262:18, 263:18 | 247:39, 244:44, 253:52, 245:01 | 262:54 | 247:49 | -5.7% | 8:21 | 1.59x · 1.54x · 1.69x (3 of 3) |
| 33 | 258:27, 259:36, 261:41, 266:38 | 247:18, 245:22, 243:43, 244:57 | 261:35 | 245:20 | -6.2% | 11:09 | 1.83x · 1.61x · 1.77x (3 of 3) |
| 44 | 264:55, 263:55, 260:07, 263:07 | 253:25, 245:37, 249:04, 249:36 | 263:01 | 249:25 | -5.2% | 6:42 | 1.65x · 1.67x · 1.65x (3 of 3) |

## Plaques

Every plaque is earned by at least one run of the matrix by the bell, except the 2 that ask for one deliberate act no model player is written to do (theHair, refund; D178). Read on the matrix at each draw, met when two or three of the draws meet it (D237): draw 0 met, draw 1 met, draw 2 met. **Met.** The reference earns 30 · 30 · 31 of 33 on the house seed (draws 0, 1, 2).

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
| fan | 110 of 125 | 10 of 11 | 179:38 | 0, 1, 2 | 232:20 |
| fork | 125 of 125 | 11 of 11 | 37:27 | 0, 1, 2 | 47:16 |
| firstInlet | 125 of 125 | 11 of 11 | 12:06 | 0, 1, 2 | 18:55 |
| ants | 110 of 125 | 10 of 11 | 14:41 | 0, 1, 2 | 21:06 |
| bots | 110 of 125 | 10 of 11 | 54:58 | 0, 1, 2 | 77:05 |
| posts | 110 of 125 | 10 of 11 | 81:20 | 0, 1, 2 | 104:26 |
| flies | 110 of 125 | 10 of 11 | 148:07 | 0, 1, 2 | 186:36 |
| firstZone | 125 of 125 | 11 of 11 | 19:49 | 0, 1, 2 | 27:58 |
| halfZones | 125 of 125 | 11 of 11 | 85:04 | 0, 1, 2 | 119:07 |
| allZones | 110 of 125 | 10 of 11 | 204:29 | 0, 1, 2 | 262:07 |
| firstFind | 125 of 125 | 11 of 11 | 13:01 | 0, 1, 2 | 19:55 |
| allFinds | 48 of 125 | 8 of 11 | 206:49 | 0, 1, 2 | - |
| theHair | 42 of 125 | 9 of 11 | 171:43 | 0, 1, 2 | - |
| firstOrder | 125 of 125 | 11 of 11 | 3:37 | 0, 1, 2 | 5:32 |
| allOrders | 102 of 125 | 9 of 11 | 245:38 | 0, 1, 2 | 254:19 |
| firstChain | 125 of 125 | 11 of 11 | 24:39 | 0, 1, 2 | 38:52 |
| bigChain | 110 of 125 | 10 of 11 | 61:39 | 0, 1, 2 | 118:58 |
| firstPerk | 125 of 125 | 11 of 11 | 2:41 | 0, 1, 2 | 20:00 |
| refund | 0 of 125 (by choice) | 0 of 11 | - | - | - |
| shoo | 125 of 125 | 11 of 11 | 9:03 | 0, 1, 2 | 14:05 |
| halfway | 110 of 125 | 10 of 11 | 164:24 | 0, 1, 2 | 209:37 |
| catalogOut | 90 of 125 | 8 of 11 | 229:44 | 0, 1, 2 | 248:34 |
| staffParty | 90 of 125 | 8 of 11 | 229:44 | 0, 1, 2 | 248:34 |
| lastCall | 110 of 125 | 10 of 11 | 203:25 | 0, 1, 2 | 260:41 |
| bell | 110 of 125 | 10 of 11 | 204:33 | 0, 1, 2 | 262:11 |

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
| 185 | 33.213% | 1798.8 | 1119.7 | 2284391.00 | $50,998,867 | 4 | 14852 | 9 | 11 | 8 |
| 190 | 35.853% | 1644.4 | 1115.3 | 2037648.51 | $61,187,110 | 4 | 14852 | 9 | 11 | 8 |
| 195 | 38.616% | 1708.5 | 1178.6 | 2992518.71 | $76,149,703 | 4 | 14852 | 9 | 14 | 8 |
| 200 | 42.807% | 2956.4 | 1427.2 | 3498872.22 | $93,644,065 | 4 | 14852 | 9 | 14 | 8 |
| 205 | 46.329% | 2354.5 | 1319.3 | 2483950.38 | $106,063,816 | 4 | 14852 | 10 | 14 | 8 |
| 210 | 50.307% | 2821.1 | 1336.2 | 4323724.34 | $127,682,438 | 4 | 14852 | 10 | 14 | 8 |
| 215 | 53.431% | 1750.3 | 1514.4 | 4403291.69 | $149,698,897 | 4 | 14852 | 10 | 14 | 8 |
| 220 | 57.324% | 2593.9 | 1472.2 | 7240021.81 | $185,899,006 | 4 | 14852 | 10 | 14 | 8 |
| 225 | 61.635% | 2995.7 | 1514.3 | 8642028.92 | $229,109,150 | 4 | 14852 | 10 | 14 | 8 |
| 230 | 65.914% | 2819.9 | 1652.7 | 9484687.41 | $276,532,587 | 4 | 14852 | 10 | 16 | 8 |
| 235 | 70.507% | 3047.4 | 1762.5 | 8595702.01 | $319,511,097 | 4 | 14852 | 10 | 16 | 8 |
| 240 | 75.369% | 3331.9 | 1752.4 | 23857171.39 | $438,796,954 | 4 | 14852 | 10 | 16 | 8 |
| 245 | 80.086% | 3147.8 | 1785.1 | 37133629.00 | $624,465,099 | 4 | 14852 | 10 | 16 | 8 |
| 250 | 86.039% | 4438.4 | 1787.8 | 60247243.51 | $925,701,317 | 4 | 14852 | 10 | 16 | 8 |
| 255 | 93.385% | 5717.9 | 1965.9 | 88299937.58 | $1,367,201,005 | 4 | 14852 | 10 | 16 | 8 |
| 260 | 99.131% | 4190.9 | 1817.0 | 40060490.19 | $1,567,503,456 | 4 | 14852 | 10 | 16 | 8 |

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
- 186:36 crew: trained flies
- 196:52 milestone: 40% of the donut
- 200:50 zone 10 certified
- 203:26 system: the swarm flag
- 209:37 milestone: 50% of the donut
- 223:00 milestone: 60% of the donut
- 232:20 tool: fan remote
- 234:32 milestone: 70% of the donut
- 244:54 milestone: 80% of the donut
- 248:35 system: the catalog bought out opens the Staff Party Fund
- 252:25 milestone: 90% of the donut
- 257:38 milestone: the countdown begins
- 260:41 system: Last Call
- 262:11 the last sprinkle and the bell

Gaps: median 4:54, longest 13:23. A zone counts when its certificate opens it; a zone finished is a closed loop, counted in the loop bands, not something new (D199).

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
| 3:00:00 | crew.flies | crew | 3:06:36 |
| 3:09:00 | zone.10 | zone | 3:20:50 |
| 3:11:54 | milestone.30 | milestone | 2:59:07 |
| 3:24:00 | system.flag | system | 3:23:26 |
| 3:29:24 | milestone.40 | milestone | 3:16:52 |
| 3:40:00 | tool.fan | tool | 3:52:20 |
| 3:43:00 | milestone.50 | milestone | 3:29:37 |
| 3:54:12 | milestone.60 | milestone | 3:43:00 |
| 4:04:18 | milestone.70 | milestone | 3:54:32 |
| 4:13:54 | milestone.80 | milestone | 4:04:54 |
| 4:18:18 | system.staffParty | system | 4:08:35 |
| 4:22:24 | milestone.90 | milestone | 4:12:25 |
| 4:27:42 | milestone.countdown | milestone | 4:17:38 |
| 4:29:36 | system.lastCall | system | 4:20:41 |
| 4:30:00 | ending | ending | 4:22:11 |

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
| 184:19 | paper.seniority | value | 4 | $6,500,000 | 23:48 | best |
| 186:36 | crew.flies | unlock | 1 | $6,000,000 | 17:57 | gate |
| 188:55 | carry.rideHopper | friction | 4 | $4,000,000 | saves 0.7 s a minute | best |
| 190:51 | legs.permits | convenience | 8 | $3,500,000 | 143:16 | best |
| 191:37 | crew.postCount | rate | 3 | $7,000,000 | 43:29 | best |
| 195:16 | crew.swarm | rate | 1 | $7,000,000 | 65:45 | random |
| 197:44 | crew.swarm | rate | 2 | $7,000,000 | 79:17 | best |
| 200:50 | paper.cert | cert | 9 | $12,000,000 | gate | gate |
| 203:26 | crew.flag | unlock | 1 | $7,000,000 | 50:11 | gate |
| 205:56 | paper.raise | value | 11 | $8,000,000 | 33:48 | random |
| 208:32 | crew.fleet | rate | 5 | $8,500,000 | 37:18 | best |
| 210:44 | crew.postPull | rate | 4 | $8,500,000 | 58:21 | best |
| 212:42 | crew.swarm | rate | 3 | $8,500,000 | 55:19 | best |
| 213:13 | crew.swarm | rate | 4 | $8,500,000 | 60:26 | best |
| 215:08 | paper.seniority | value | 5 | $15,000,000 | 22:24 | best |
| 216:59 | carry.rideHopper | friction | 5 | $8,500,000 | saves 1.5 s a minute | random |
| 218:51 | crew.swarm | rate | 5 | $8,500,000 | 52:14 | best |
| 219:49 | carry.hookupRange | convenience | 5 | $8,500,000 | 100:28 | best |
| 221:50 | crew.swarm | rate | 6 | $15,000,000 | 61:41 | best |
| 223:35 | carry.rideHopper | friction | 6 | $15,000,000 | saves 1.9 s a minute | best |
| 226:03 | crew.postCount | rate | 4 | $22,000,000 | 39:42 | best |
| 228:16 | paper.tips | value | 4 | $26,000,000 | 52:51 | random |
| 232:20 | fan.unlock | unlock | 1 | $35,000,000 | 11:43 | gate |
| 235:15 | paper.seniority | value | 6 | $30,000,000 | 21:46 | best |
| 236:42 | crew.postRadius | convenience | 5 | $30,000,000 | 65:23 | best |
| 239:14 | paper.seniority | value | 7 | $40,000,000 | 37:20 | best |
| 239:44 | paper.raise | value | 12 | $35,000,000 | 35:50 | best |
| 240:38 | fan.length | rate | 1 | $35,000,000 | 44:02 | best |
| 241:39 | fan.cooldown | rate | 1 | $35,000,000 | 38:18 | best |
| 242:26 | fan.cooldown | rate | 2 | $35,000,000 | 28:12 | best |
| 243:19 | paper.raise | value | 13 | $50,000,000 | 22:01 | random |
| 244:55 | fan.width | rate | 1 | $35,000,000 | 25:05 | best |
| 245:36 | fan.length | rate | 2 | $35,000,000 | 24:13 | best |
| 245:50 | fan.width | rate | 2 | $35,000,000 | 21:52 | best |
| 247:19 | paper.seniority | value | 8 | $55,000,000 | 17:42 | random |
| 248:34 | paper.seniority | value | 9 | $65,000,000 | 20:40 | best |

Median gap between purchases: 33 s in the first 30 minutes, 57 s after. Median payback of the levels whose worth is income: 19:15.

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house share.4:00 | 76.031% · 76.364% · 72.627% (3 of 3) | 75.369% · 77.305% · 72.502% (3 of 3) |
| steady house finish | 4:20:36 · 4:21:18 · 4:24:07 (3 of 3) | 4:22:11 · 4:21:12 · 4:26:02 (3 of 3) |
| steady house cadence.180+ | 83 s · 95 s · 108 s (3 of 3) | 116 s · 98 s · 110 s (3 of 3) |
| steady house cadence.max | **4:01** · **4:12** · **4:14** (0 of 3) | **4:04** · **4:10** · 3:52 (1 of 3) |
| steady house catalog.last | 231 of 231 levels; the last at 4:05:56, 83.159% · 231 of 231 levels; the last at 4:07:14, 83.994% · 231 of 231 levels; the last at 4:10:29, 83.521% (3 of 3) | 231 of 231 levels; the last at 4:08:34, 83.680% · 231 of 231 levels; the last at 4:06:29, 85.089% · 231 of 231 levels; the last at 4:12:35, 84.779% (3 of 3) |
| steady house novelty.median | 4:54 · 4:34 · 4:44 (3 of 3) | 4:54 · 4:41 · 4:59 (3 of 3) |
| steady house novelty.max | 13:10 · 12:36 · **15:00** (2 of 3) | 13:23 · 12:15 · **15:00** (2 of 3) |
| steady house milestone.gap | longest 13:10 (50% to 60%, 3:29:28 to 3:42:38); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 12:36 (50% to 60%, 3:30:24 to 3:42:59); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 11:54 (60% to 70%, 3:45:56 to 3:57:50); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) | longest 13:23 (50% to 60%, 3:29:37 to 3:43:00); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 12:28 (300,000 to 500,000, 0:59:55 to 1:12:24); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 13:16 (50% to 60%, 3:33:57 to 3:47:12); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) |
| steady house milestone.floor | shortest 6:13 (45% to 50%, 3:23:15 to 3:29:28) · shortest 6:09 (1,250,000 to 1,500,000, 1:36:10 to 1:42:18) · shortest 6:22 (40% to 45%, 3:20:52 to 3:27:14) (3 of 3) | shortest 6:04 (40% to 45%, 3:16:52 to 3:22:56) · shortest 6:09 (1,250,000 to 1,500,000, 1:36:10 to 1:42:18) · shortest 6:41 (1,250,000 to 1,500,000, 1:37:24 to 1:44:05) (3 of 3) |
| steady house payback.rise.seed | **0-30: 7:27; 30-60: 13:41; 60-90: 19:59; 90-120: 18:55; 120-150: 44:21; 150-180: 33:24; 180-210: 43:29; 210-240: 37:22** · **0-30: 7:34; 30-60: 12:09; 60-90: 21:26; 90-120: 19:10; 120-150: 42:35; 150-180: 36:31; 180-210: 46:34; 210-240: 39:24** · **0-30: 6:44; 30-60: 13:06; 60-90: 21:33; 90-120: 20:39; 120-150: 34:20; 150-180: 46:14; 180-210: 48:17; 210-240: 46:12** (0 of 3) | **0-30: 7:27; 30-60: 13:41; 60-90: 19:59; 90-120: 18:55; 120-150: 44:21; 150-180: 33:24; 180-210: 40:24; 210-240: 45:58** · **0-30: 7:34; 30-60: 12:09; 60-90: 21:26; 90-120: 19:10; 120-150: 42:35; 150-180: 36:31; 180-210: 46:56; 210-240: 48:24** · **0-30: 6:44; 30-60: 13:06; 60-90: 21:33; 90-120: 20:39; 120-150: 34:20; 150-180: 46:14; 180-210: 39:10; 210-240: 50:09** (0 of 3) |
| steady house payback.time | 41 bought, 34 chosen, 7 random; saving 0.2 s to 4.0 s a minute, median 1.5 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 4.8 s a minute, median 1.2 s · 41 bought, 33 chosen, 8 random; saving 0.3 s to 3.9 s a minute, median 1.1 s (3 of 3) | 41 bought, 34 chosen, 7 random; saving 0.2 s to 4.0 s a minute, median 1.5 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 4.8 s a minute, median 1.3 s · 41 bought, 33 chosen, 8 random; saving 0.3 s to 3.9 s a minute, median 1.1 s (3 of 3) |
| steady house tool.ahead.play | brush 3.21x, scraper 1.83x, vac 1.85x, Glazier 1.88x, fan with the Glazier 1.93x · brush 3.24x, scraper 1.96x, vac 1.98x, Glazier 1.52x, fan with the Glazier 1.98x · brush 3.15x, scraper 2.14x, vac 1.84x, Glazier 1.42x, fan with the Glazier 2.21x (3 of 3) | brush 3.21x, scraper 1.83x, vac 1.85x, Glazier 1.88x, fan with the Glazier 1.71x · brush 3.24x, scraper 1.96x, vac 1.98x, Glazier 1.52x, fan with the Glazier 1.59x · brush 3.15x, scraper 2.14x, vac 1.84x, Glazier 1.42x, fan with the Glazier 2.03x (3 of 3) |
| steady house tool.ahead.shift | **brush 3.88x, scraper 1.29x, vac 1.96x, Glazier 1.76x, fan with the Glazier 0.94x** · **brush 3.97x, scraper 1.76x, vac 2.30x, Glazier 1.76x, fan with the Glazier 1.21x** · brush 4.60x, scraper 1.68x, vac 2.08x, Glazier 1.68x, fan with the Glazier 1.74x (1 of 3) | **brush 3.88x, scraper 1.29x, vac 1.96x, Glazier 1.76x, fan with the Glazier 0.97x** · **brush 3.97x, scraper 1.76x, vac 2.30x, Glazier 1.76x, fan with the Glazier 1.14x** · **brush 4.60x, scraper 1.68x, vac 2.08x, Glazier 1.68x, fan with the Glazier 1.22x** (0 of 3) |
| steady house removal.rising.seed | **5 < 21 < 52 < 72 < 129 < 217 < 278 < 380 < 536 < 589 < 746 < 1054 < 1287 < 1302 < 1881 < 1962 < 2489 < 2928 < 2825 < 3474 < 4143 < 3772 < 5028 < 4640 < 6672 /s** · **5 < 21 < 52 < 67 < 140 < 218 < 272 < 385 < 557 < 621 < 752 < 933 < 1234 < 1196 < 1745 < 1962 < 2621 < 2769 < 3092 < 3602 < 3742 < 3966 < 4664 < 5369 < 6064 /s** · **5 < 21 < 50 < 69 < 131 < 192 < 269 < 458 < 510 < 545 < 696 < 904 < 1162 < 1235 < 1705 < 1821 < 2166 < 2955 < 3041 < 2646 < 3949 < 3935 < 4701 < 4861 < 5417 < 7494 /s** (0 of 3) | **5 < 21 < 52 < 72 < 129 < 217 < 278 < 380 < 536 < 589 < 746 < 1054 < 1287 < 1302 < 1881 < 1962 < 2489 < 2928 < 2844 < 3641 < 3927 < 3674 < 4497 < 4951 < 5587 < 6855 /s** · **5 < 21 < 52 < 67 < 140 < 218 < 272 < 385 < 557 < 621 < 752 < 933 < 1234 < 1196 < 1745 < 1962 < 2621 < 2769 < 3090 < 3406 < 3922 < 4151 < 4783 < 5575 < 6564 /s** · **5 < 21 < 50 < 69 < 131 < 192 < 269 < 458 < 510 < 545 < 696 < 904 < 1162 < 1235 < 1705 < 1821 < 2166 < 2955 < 3041 < 3051 < 3867 < 3317 < 4422 < 5370 < 5273 < 6808 /s** (0 of 3) |
| steady house tickets.pace | 36 by 260:36, one every 6:38; 40 done · 36 by 261:18, one every 6:37; 40 done · 36 by 264:07, one every 6:44; 40 done (3 of 3) | 36 by 262:11, one every 6:39; 40 done · 36 by 261:12, one every 6:37; 40 done · 36 by 266:02, one every 6:44; 40 done (3 of 3) |
| steady house finds.pace | 22 by 260:36, one every 11:51 · 24 by 261:18, one every 10:53 · **22 by 264:07, one every 12:00** (2 of 3) | 23 by 262:11, one every 11:24 · 23 by 261:12, one every 11:21 · 24 by 266:02, one every 11:05 (3 of 3) |
| steady house loops.15 | longest gap 9:03 · longest gap 8:36 · longest gap 8:53 (3 of 3) | longest gap 9:15 · longest gap 8:36 · longest gap 8:11 (3 of 3) |
| steady house loops.45 | longest gap 13:10 · longest gap 12:36 · longest gap 11:45 (3 of 3) | longest gap 10:26 · longest gap 10:28 · longest gap 13:16 (3 of 3) |
| steady house stars.share | 157 by 260:36 (69%); 16 perks taken · 161 by 261:18 (71%); 16 perks taken · 157 by 264:07 (69%); 16 perks taken (3 of 3) | 159 by 262:11 (70%); 16 perks taken · 159 by 261:12 (70%); 16 perks taken · 161 by 266:02 (71%); 16 perks taken (3 of 3) |
| steady 11 share.4:00 | 78.775% · 72.741% · 74.403% (3 of 3) | 78.882% · 73.477% · 74.888% (3 of 3) |
| steady 11 finish | 4:17:49 · 4:25:30 · 4:23:30 (3 of 3) | 4:18:58 · 4:23:20 · 4:22:02 (3 of 3) |
| steady 11 cadence.180+ | 97 s · 109 s · 98 s (3 of 3) | 118 s · 103 s · **120 s** (2 of 3) |
| steady 11 cadence.max | **4:11** · 3:41 · 3:58 (2 of 3) | 3:15 · 3:41 · 3:39 (3 of 3) |
| steady 11 catalog.last | 231 of 231 levels; the last at 4:04:34, 83.728% · 231 of 231 levels; the last at 4:12:16, 85.370% · 231 of 231 levels; the last at 4:10:17, 84.550% (3 of 3) | 231 of 231 levels; the last at 4:05:00, 83.362% · 231 of 231 levels; the last at 4:09:23, 83.524% · 231 of 231 levels; the last at 4:09:09, 85.281% (3 of 3) |
| steady 11 novelty.median | 4:42 · 5:05 · 5:10 (3 of 3) | 4:51 · 4:50 · 5:05 (3 of 3) |
| steady 11 novelty.max | 12:33 · **16:04** · 13:07 (2 of 3) | 12:06 · **16:04** · 13:07 (2 of 3) |
| steady 11 milestone.gap | longest 12:33 (50% to 60%, 3:28:53 to 3:41:26); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:55 (16% to 20%, 2:28:15 to 2:41:10); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 12:17 (50% to 60%, 3:31:40 to 3:43:57); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) | longest 12:02 (16% to 20%, 2:26:47 to 2:38:49); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:55 (16% to 20%, 2:28:15 to 2:41:10); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 13:06 (50% to 60%, 3:30:31 to 3:43:37); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) |
| steady 11 milestone.floor | shortest 6:31 (1,250,000 to 1,500,000, 1:33:56 to 1:40:27) · shortest 6:35 (1,250,000 to 1,500,000, 1:34:58 to 1:41:33) · shortest 6:39 (1,250,000 to 1,500,000, 1:35:36 to 1:42:16) (3 of 3) | shortest 6:31 (1,250,000 to 1,500,000, 1:33:56 to 1:40:27) · shortest 6:35 (1,250,000 to 1,500,000, 1:34:58 to 1:41:33) · shortest 6:35 (40% to 45%, 3:16:31 to 3:23:05) (3 of 3) |
| steady 11 payback.rise.seed | **0-30: 6:57; 30-60: 14:01; 60-90: 17:47; 90-120: 19:38; 120-150: 37:55; 150-180: 45:20; 180-210: 38:49; 210-240: 39:59** · **0-30: 8:12; 30-60: 12:39; 60-90: 20:11; 90-120: 19:00; 120-150: 45:47; 150-180: 49:31; 180-210: 39:14; 210-240: 42:28** · **0-30: 7:30; 30-60: 14:55; 60-90: 23:00; 90-120: 20:59; 120-150: 37:55; 150-180: 42:55; 180-210: 46:30; 210-240: 43:53** (0 of 3) | **0-30: 6:57; 30-60: 14:01; 60-90: 17:47; 90-120: 19:38; 120-150: 37:55; 150-180: 45:20; 180-210: 46:56; 210-240: 35:40** · **0-30: 8:12; 30-60: 12:39; 60-90: 20:11; 90-120: 19:00; 120-150: 45:47; 150-180: 49:31; 180-210: 34:51; 210-240: 44:50** · **0-30: 7:30; 30-60: 14:55; 60-90: 23:00; 90-120: 20:59; 120-150: 37:55; 150-180: 42:55; 180-210: 53:57; 210-240: 52:18** (0 of 3) |
| steady 11 payback.time | 41 bought, 30 chosen, 11 random; saving 0.3 s to 4.6 s a minute, median 1.2 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 3.9 s a minute, median 1.4 s · 41 bought, 34 chosen, 7 random; saving 0.3 s to 3.9 s a minute, median 1.4 s (3 of 3) | 41 bought, 31 chosen, 10 random; saving 0.3 s to 4.6 s a minute, median 1.2 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 3.9 s a minute, median 1.3 s · 41 bought, 35 chosen, 6 random; saving 0.3 s to 3.9 s a minute, median 1.4 s (3 of 3) |
| steady 11 tool.ahead.play | brush 3.23x, scraper 2.02x, vac 1.54x, Glazier 1.62x, fan with the Glazier 2.43x · brush 3.31x, scraper 2.04x, vac 1.28x, Glazier 1.61x, fan with the Glazier 1.40x · brush 3.17x, scraper 1.58x, vac 1.32x, Glazier 1.36x, fan with the Glazier 2.09x (3 of 3) | brush 3.23x, scraper 2.02x, vac 1.54x, Glazier 1.62x, fan with the Glazier 2.19x · brush 3.31x, scraper 2.04x, vac 1.28x, Glazier 1.61x, fan with the Glazier 1.87x · brush 3.17x, scraper 1.58x, vac 1.32x, Glazier 1.36x, fan with the Glazier 1.62x (3 of 3) |
| steady 11 tool.ahead.shift | brush 3.93x, scraper 1.77x, vac 1.65x, Glazier 1.48x, fan with the Glazier 1.58x · **brush 4.78x, scraper 1.58x, vac 1.30x, Glazier 2.64x, fan with the Glazier 0.82x** · **brush 3.95x, scraper 1.25x, vac 1.48x, Glazier 1.55x, fan with the Glazier 0.95x** (1 of 3) | **brush 3.93x, scraper 1.77x, vac 1.65x, Glazier 1.48x, fan with the Glazier 1.24x** · **brush 4.78x, scraper 1.58x, vac 1.30x, Glazier 2.64x, fan with the Glazier 1.79x** · **brush 3.95x, scraper 1.25x, vac 1.48x, Glazier 1.55x, fan with the Glazier 1.17x** (0 of 3) |
| steady 11 removal.rising.seed | **5 < 22 < 53 < 70 < 140 < 211 < 327 < 491 < 589 < 554 < 745 < 952 < 1297 < 1581 < 1861 < 1840 < 2468 < 3160 < 3115 < 3173 < 3943 < 4152 < 4806 < 5693 < 6302 /s** · **5 < 23 < 52 < 76 < 129 < 205 < 307 < 438 < 571 < 592 < 773 < 1007 < 1321 < 1277 < 1899 < 1603 < 2420 < 2598 < 2684 < 3345 < 3492 < 3945 < 4487 < 4838 < 5311 < 7169 /s** · **5 < 22 < 52 < 73 < 118 < 207 < 328 < 483 < 489 < 587 < 656 < 876 < 1098 < 1478 < 1990 < 2079 < 2651 < 2926 < 2642 < 3392 < 3440 < 3904 < 4758 < 4705 < 5095 < 7367 /s** (0 of 3) | **5 < 22 < 53 < 70 < 140 < 211 < 327 < 491 < 589 < 554 < 745 < 952 < 1297 < 1581 < 1861 < 1840 < 2468 < 3160 < 3100 < 3424 < 3784 < 4418 < 4715 < 5496 < 6396 /s** · **5 < 23 < 52 < 76 < 129 < 205 < 307 < 438 < 571 < 592 < 773 < 1007 < 1321 < 1277 < 1899 < 1603 < 2420 < 2598 < 2726 < 3285 < 3882 < 3650 < 4797 < 4836 < 5706 < 7286 /s** · **5 < 22 < 52 < 73 < 118 < 207 < 328 < 483 < 489 < 587 < 656 < 876 < 1098 < 1478 < 1990 < 2079 < 2651 < 2926 < 2653 < 3657 < 3522 < 3873 < 4357 < 5034 < 6108 < 6676 /s** (0 of 3) |
| steady 11 tickets.pace | 36 by 257:49, one every 6:34; 40 done · 36 by 265:30, one every 6:45; 40 done · 36 by 263:30, one every 6:42; 40 done (3 of 3) | 36 by 258:58, one every 6:34; 40 done · 36 by 263:20, one every 6:43; 40 done · 36 by 262:02, one every 6:40; 40 done (3 of 3) |
| steady 11 finds.pace | 25 by 257:49, one every 10:19 · 25 by 265:30, one every 10:37 · 24 by 263:30, one every 10:59 (3 of 3) | 25 by 258:58, one every 10:22 · 24 by 263:20, one every 10:58 · 24 by 262:02, one every 10:55 (3 of 3) |
| steady 11 loops.15 | longest gap 7:15 · longest gap 7:56 · longest gap 8:17 (3 of 3) | longest gap 7:15 · longest gap 7:56 · longest gap 8:19 (3 of 3) |
| steady 11 loops.45 | longest gap 12:33 · longest gap 12:02 · longest gap 12:17 (3 of 3) | longest gap 11:57 · longest gap 11:47 · longest gap 13:06 (3 of 3) |
| steady 11 stars.share | 164 by 257:49 (72%); 16 perks taken · 164 by 265:30 (72%); 16 perks taken · 169 by 263:30 (74%); 17 perks taken (3 of 3) | 164 by 258:58 (72%); 16 perks taken · 161 by 263:20 (71%); 16 perks taken · 161 by 262:02 (71%); 16 perks taken (3 of 3) |
| steady 22 share.4:00 | 75.362% · 73.298% · 76.149% (3 of 3) | 76.380% · 74.110% · 75.938% (3 of 3) |
| steady 22 finish | 4:23:06 · 4:25:45 · 4:21:49 (3 of 3) | 4:22:13 · 4:23:48 · 4:22:18 (3 of 3) |
| steady 22 cadence.180+ | 101 s · 118 s · 100 s (3 of 3) | 105 s · 118 s · 104 s (3 of 3) |
| steady 22 cadence.max | **4:13** · **4:03** · **4:15** (0 of 3) | **4:53** · **4:11** · 3:57 (1 of 3) |
| steady 22 catalog.last | 231 of 231 levels; the last at 4:09:11, 83.485% · 231 of 231 levels; the last at 4:13:04, 86.767% · 231 of 231 levels; the last at 4:07:58, 83.173% (3 of 3) | 231 of 231 levels; the last at 4:09:23, 85.295% · 231 of 231 levels; the last at 4:11:19, 85.396% · 231 of 231 levels; the last at 4:10:55, 87.698% (3 of 3) |
| steady 22 novelty.median | 4:53 · 5:18 · 4:31 (3 of 3) | 4:53 · 5:16 · 5:03 (3 of 3) |
| steady 22 novelty.max | 13:18 · **15:30** · 11:45 (2 of 3) | 13:00 · **15:30** · 12:13 (2 of 3) |
| steady 22 milestone.gap | longest 13:26 (100,000 to 200,000, 0:42:26 to 0:55:52); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:24 (50% to 60%, 3:33:04 to 3:45:28); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 11:54 (300,000 to 500,000, 1:00:23 to 1:12:17); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) | longest 13:26 (100,000 to 200,000, 0:42:26 to 0:55:52); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:08 (50% to 60%, 3:33:32 to 3:45:41); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 12:13 (50% to 60%, 3:30:51 to 3:43:04); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) |
| steady 22 milestone.floor | shortest 6:34 (1,250,000 to 1,500,000, 1:37:40 to 1:44:13) · shortest 6:36 (500,000 to 700,000, 1:12:26 to 1:19:02) · shortest 6:42 (1,250,000 to 1,500,000, 1:37:53 to 1:44:35) (3 of 3) | shortest 6:05 (45% to 50%, 3:25:34 to 3:31:39) · shortest 6:28 (40% to 45%, 3:18:58 to 3:25:26) · shortest 6:36 (45% to 50%, 3:24:15 to 3:30:51) (3 of 3) |
| steady 22 payback.rise.seed | **0-30: 6:43; 30-60: 12:28; 60-90: 18:10; 90-120: 18:55; 120-150: 36:59; 150-180: 46:54; 180-210: 40:02; 210-240: 35:55** · **0-30: 7:11; 30-60: 15:12; 60-90: 20:12; 90-120: 19:17; 120-150: 38:04; 150-180: 39:44; 180-210: 42:55; 210-240: 49:08** · **0-30: 7:03; 30-60: 13:34; 60-90: 19:09; 90-120: 19:41; 120-150: 32:27; 150-180: 48:49; 180-210: 45:51; 210-240: 39:12** (0 of 3) | **0-30: 6:43; 30-60: 12:28; 60-90: 18:10; 90-120: 18:55; 120-150: 36:59; 150-180: 46:54; 180-210: 33:51; 210-240: 39:10** · **0-30: 7:11; 30-60: 15:12; 60-90: 20:12; 90-120: 19:17; 120-150: 38:04; 150-180: 39:44; 180-210: 30:54; 210-240: 41:06** · **0-30: 7:03; 30-60: 13:34; 60-90: 19:09; 90-120: 19:41; 120-150: 32:27; 150-180: 48:49; 180-210: 38:59; 210-240: 35:34** (0 of 3) |
| steady 22 payback.outliers | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | **1 of 123: crew.swarm 2 at 201:31 3.1x** · 0 of 123 · 0 of 123 (2 of 3) |
| steady 22 payback.time | 41 bought, 29 chosen, 12 random; saving 0.1 s to 3.9 s a minute, median 1.6 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.7 s a minute, median 1.2 s · 41 bought, 28 chosen, 13 random; saving 0.3 s to 4.3 s a minute, median 1.4 s (3 of 3) | 41 bought, 29 chosen, 12 random; saving 0.1 s to 3.9 s a minute, median 2.0 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.7 s a minute, median 1.5 s · 41 bought, 27 chosen, 14 random; saving 0.3 s to 4.3 s a minute, median 1.6 s (3 of 3) |
| steady 22 tool.ahead.play | brush 3.27x, scraper 1.92x, vac 1.46x, Glazier 1.43x, fan with the Glazier 1.88x · brush 3.14x, scraper 2.07x, vac 1.47x, Glazier 1.60x, fan with the Glazier 1.96x · brush 3.12x, scraper 2.20x, vac 1.77x, Glazier 1.59x, fan with the Glazier 1.79x (3 of 3) | brush 3.27x, scraper 1.92x, vac 1.46x, Glazier 1.43x, fan with the Glazier 2.16x · brush 3.14x, scraper 2.07x, vac 1.47x, Glazier 1.60x, fan with the Glazier 1.90x · brush 3.12x, scraper 2.20x, vac 1.77x, Glazier 1.59x, fan with the Glazier 1.78x (3 of 3) |
| steady 22 tool.ahead.shift | brush 3.93x, scraper 1.56x, vac 1.49x, Glazier 1.50x, fan with the Glazier 1.43x · brush 4.36x, scraper 1.98x, vac 1.55x, Glazier 1.51x, fan with the Glazier 1.40x · **brush 3.92x, scraper 1.83x, vac 1.77x, Glazier 1.49x, fan with the Glazier 1.10x** (2 of 3) | brush 3.93x, scraper 1.56x, vac 1.49x, Glazier 1.50x, fan with the Glazier 1.66x · **brush 4.36x, scraper 1.98x, vac 1.55x, Glazier 1.51x, fan with the Glazier 1.28x** · **brush 3.92x, scraper 1.83x, vac 1.77x, Glazier 1.49x, fan with the Glazier 1.26x** (1 of 3) |
| steady 22 removal.rising.seed | **5 < 22 < 49 < 68 < 109 < 193 < 259 < 426 < 541 < 553 < 709 < 906 < 1146 < 1306 < 1807 < 2057 < 2484 < 2638 < 2995 < 3449 < 3472 < 3926 < 4437 < 5904 < 4832 < 7266 /s** · **5 < 20 < 47 < 70 < 125 < 197 < 292 < 457 < 561 < 589 < 669 < 959 < 1140 < 1353 < 1834 < 1888 < 2375 < 2972 < 2490 < 3297 < 3624 < 3714 < 4617 < 5083 < 5053 < 6352 /s** · 5 < 22 < 47 < 68 < 127 < 218 < 283 < 382 < 511 < 565 < 696 < 859 < 1286 < 1479 < 1790 < 1938 < 2484 < 2737 < 3024 < 3112 < 3888 < 4125 < 4887 < 5338 < 5492 < 6689 /s (1 of 3) | **5 < 22 < 49 < 68 < 109 < 193 < 259 < 426 < 541 < 553 < 709 < 906 < 1146 < 1306 < 1807 < 2057 < 2484 < 2638 < 2995 < 3373 < 3823 < 4142 < 4395 < 5989 < 4906 < 6873 /s** · **5 < 20 < 47 < 70 < 125 < 197 < 292 < 457 < 561 < 589 < 669 < 959 < 1140 < 1353 < 1834 < 1888 < 2375 < 2972 < 2490 < 3159 < 3950 < 3494 < 4744 < 5413 < 5237 < 7182 /s** · **5 < 22 < 47 < 68 < 127 < 218 < 283 < 382 < 511 < 565 < 696 < 859 < 1286 < 1479 < 1790 < 1938 < 2484 < 2737 < 3011 < 3305 < 4108 < 4010 < 4561 < 5271 < 5720 < 6097 /s** (0 of 3) |
| steady 22 tickets.pace | 36 by 263:06, one every 6:40; 40 done · 36 by 265:45, one every 6:43; 40 done · 36 by 261:49, one every 6:39; 40 done (3 of 3) | 36 by 262:13, one every 6:39; 40 done · 36 by 263:48, one every 6:42; 40 done · 36 by 262:18, one every 6:39; 39 done (3 of 3) |
| steady 22 finds.pace | 23 by 263:06, one every 11:26 · 24 by 265:45, one every 11:04 · 23 by 261:49, one every 11:23 (3 of 3) | 24 by 262:13, one every 10:56 · 24 by 263:48, one every 11:00 · 24 by 262:18, one every 10:56 (3 of 3) |
| steady 22 loops.15 | longest gap 9:04 · longest gap 9:03 · longest gap 8:24 (3 of 3) | longest gap 8:16 · longest gap 9:03 · longest gap 9:46 (3 of 3) |
| steady 22 loops.45 | longest gap 12:42 · longest gap 12:24 · longest gap 10:29 (3 of 3) | longest gap 12:23 · longest gap 12:08 · longest gap 12:13 (3 of 3) |
| steady 22 stars.share | 160 by 263:06 (70%); 16 perks taken · 162 by 265:45 (71%); 16 perks taken · 160 by 261:49 (70%); 16 perks taken (3 of 3) | 162 by 262:13 (71%); 16 perks taken · 169 by 263:48 (74%); 17 perks taken · 161 by 262:18 (71%); 16 perks taken (3 of 3) |
| steady 33 share.4:00 | 78.775% · **80.265%** · 78.757% (2 of 3) | **80.651%** · 79.875% · 76.503% (2 of 3) |
| steady 33 finish | 4:18:33 · 4:17:29 · 4:18:45 (3 of 3) | 4:18:27 · 4:19:36 · 4:21:41 (3 of 3) |
| steady 33 cadence.180+ | 95 s · 99 s · 99 s (3 of 3) | 111 s · 108 s · 103 s (3 of 3) |
| steady 33 cadence.max | 3:46 · 3:31 · 3:58 (3 of 3) | 3:38 · 3:41 · **5:16** (2 of 3) |
| steady 33 catalog.last | 231 of 231 levels; the last at 4:04:38, 85.163% · 231 of 231 levels; the last at 4:02:23, 82.387% · 231 of 231 levels; the last at 4:05:52, 85.705% (3 of 3) | 231 of 231 levels; the last at 4:02:29, 83.428% · 231 of 231 levels; the last at 4:03:14, 83.526% · 231 of 231 levels; the last at 4:07:55, 85.609% (3 of 3) |
| steady 33 novelty.median | 4:45 · 5:06 · 4:42 (3 of 3) | 5:10 · 5:40 · 4:52 (3 of 3) |
| steady 33 milestone.gap | longest 11:49 (60% to 70%, 3:39:55 to 3:51:43); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 12:00 (50% to 60%, 3:27:25 to 3:39:25); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:15 (16% to 20%, 2:26:45 to 2:38:59); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) | longest 11:34 (50% to 60%, 3:27:51 to 3:39:25); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 11:44 (60% to 70%, 3:38:56 to 3:50:40); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:15 (16% to 20%, 2:26:45 to 2:38:59); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) |
| steady 33 milestone.floor | shortest 6:01 (1,250,000 to 1,500,000, 1:35:19 to 1:41:20) · shortest 6:39 (200,000 to 300,000, 0:52:40 to 0:59:19) · shortest 6:32 (200,000 to 300,000, 0:53:27 to 0:59:59) (3 of 3) | shortest 6:01 (1,250,000 to 1,500,000, 1:35:19 to 1:41:20) · shortest 6:27 (40% to 45%, 3:14:15 to 3:20:42) · shortest 6:32 (200,000 to 300,000, 0:53:27 to 0:59:59) (3 of 3) |
| steady 33 payback.rise.seed | **0-30: 7:16; 30-60: 14:01; 60-90: 21:45; 90-120: 19:25; 120-150: 37:51; 150-180: 42:04; 180-210: 35:15; 210-240: 32:38** · **0-30: 6:57; 30-60: 13:21; 60-90: 22:16; 90-120: 19:18; 120-150: 38:32; 150-180: 35:22; 180-210: 38:48; 210-240: 30:33** · **0-30: 8:01; 30-60: 13:29; 60-90: 20:43; 90-120: 19:23; 120-150: 37:27; 150-180: 46:31; 180-210: 42:43; 210-240: 43:28** (0 of 3) | **0-30: 7:16; 30-60: 14:01; 60-90: 21:45; 90-120: 19:25; 120-150: 37:51; 150-180: 42:04; 180-210: 47:07; 210-240: 27:05** · **0-30: 6:57; 30-60: 13:21; 60-90: 22:16; 90-120: 19:18; 120-150: 38:32; 150-180: 35:22; 180-210: 43:38; 210-240: 28:50** · **0-30: 8:01; 30-60: 13:29; 60-90: 20:43; 90-120: 19:23; 120-150: 37:27; 150-180: 46:31; 180-210: 42:29; 210-240: 47:48** (0 of 3) |
| steady 33 payback.time | 41 bought, 31 chosen, 10 random; saving 0.2 s to 4.0 s a minute, median 1.2 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.1 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.0 s to 4.0 s a minute, median 1.5 s (3 of 3) | 41 bought, 32 chosen, 9 random; saving 0.2 s to 4.0 s a minute, median 1.2 s · 41 bought, 30 chosen, 11 random; saving 0.1 s to 5.1 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.0 s to 4.0 s a minute, median 1.5 s (3 of 3) |
| steady 33 tool.ahead.play | brush 3.19x, scraper 1.95x, vac 1.39x, Glazier 1.60x, fan with the Glazier 2.03x · brush 3.28x, scraper 1.90x, vac 1.51x, Glazier 1.34x, fan with the Glazier 1.72x · brush 3.35x, scraper 2.20x, vac 1.63x, Glazier 1.57x, fan with the Glazier 1.68x (3 of 3) | brush 3.19x, scraper 1.95x, vac 1.39x, Glazier 1.60x, fan with the Glazier 1.90x · brush 3.28x, scraper 1.90x, vac 1.51x, Glazier 1.34x, fan with the Glazier 1.99x · brush 3.35x, scraper 2.20x, vac 1.63x, Glazier 1.57x, fan with the Glazier 2.06x (3 of 3) |
| steady 33 tool.ahead.shift | **brush 4.11x, scraper 1.82x, vac 1.44x, Glazier 1.33x, fan with the Glazier 1.30x** · **brush 3.91x, scraper 1.76x, vac 1.68x, Glazier 1.69x, fan with the Glazier 1.02x** · **brush 4.41x, scraper 1.76x, vac 1.51x, Glazier 1.96x, fan with the Glazier 1.17x** (0 of 3) | **brush 4.11x, scraper 1.82x, vac 1.44x, Glazier 1.33x, fan with the Glazier 1.52x** · **brush 3.91x, scraper 1.76x, vac 1.68x, Glazier 1.69x, fan with the Glazier 1.32x** · brush 4.41x, scraper 1.76x, vac 1.51x, Glazier 1.96x, fan with the Glazier 1.43x (1 of 3) |
| steady 33 removal.rising.seed | **5 < 24 < 51 < 69 < 128 < 229 < 321 < 459 < 504 < 601 < 882 < 1178 < 1297 < 1671 < 1778 < 2056 < 2530 < 2985 < 2931 < 3603 < 3329 < 4825 < 4243 < 5546 < 6663 /s** · **5 < 25 < 49 < 72 < 136 < 231 < 307 < 501 < 585 < 613 < 848 < 1082 < 1239 < 1558 < 1694 < 2205 < 2838 < 2739 < 3220 < 3400 < 3790 < 4403 < 5783 < 4704 < 6773 /s** · **5 < 20 < 54 < 69 < 133 < 220 < 309 < 460 < 532 < 584 < 826 < 1084 < 1237 < 1380 < 2118 < 1651 < 2813 < 3013 < 2693 < 3648 < 3678 < 4735 < 4672 < 5304 < 6265 /s** (0 of 3) | **5 < 24 < 51 < 69 < 128 < 229 < 321 < 459 < 504 < 601 < 882 < 1178 < 1297 < 1671 < 1778 < 2056 < 2530 < 2985 < 2931 < 3783 < 3689 < 4513 < 4918 < 5625 < 6845 /s** · **5 < 25 < 49 < 72 < 136 < 231 < 307 < 501 < 585 < 613 < 848 < 1082 < 1239 < 1558 < 1694 < 2205 < 2838 < 2739 < 3137 < 3498 < 3669 < 4732 < 4631 < 5429 < 5679 /s** · **5 < 20 < 54 < 69 < 133 < 220 < 309 < 460 < 532 < 584 < 826 < 1084 < 1237 < 1380 < 2118 < 1651 < 2813 < 3013 < 2751 < 3540 < 3297 < 4293 < 4112 < 5556 < 6578 < 5402 /s** (0 of 3) |
| steady 33 tickets.pace | 36 by 258:33, one every 6:33; 40 done · 36 by 257:29, one every 6:29; 40 done · 36 by 258:45, one every 6:33; 40 done (3 of 3) | 36 by 258:27, one every 6:30; 40 done · 36 by 259:36, one every 6:31; 40 done · 36 by 261:41, one every 6:37; 40 done (3 of 3) |
| steady 33 finds.pace | 22 by 258:33, one every 11:45 · 23 by 257:29, one every 11:12 · 22 by 258:45, one every 11:46 (3 of 3) | 22 by 258:27, one every 11:45 · 23 by 259:36, one every 11:17 · 23 by 261:41, one every 11:23 (3 of 3) |
| steady 33 loops.45 | longest gap 11:27 · longest gap 12:00 · longest gap 11:24 (3 of 3) | longest gap 11:34 · longest gap 11:12 · longest gap 11:40 (3 of 3) |
| steady 33 stars.share | 157 by 258:33 (69%); 16 perks taken · 159 by 257:29 (70%); 16 perks taken · 157 by 258:45 (69%); 16 perks taken (3 of 3) | 157 by 258:27 (69%); 16 perks taken · 167 by 259:36 (73%); 17 perks taken · 159 by 261:41 (70%); 16 perks taken (3 of 3) |
| steady 44 share.4:00 | 73.920% · 74.417% · 77.309% (3 of 3) | 73.109% · 74.260% · 77.629% (3 of 3) |
| steady 44 finish | 4:25:04 · 4:24:47 · 4:20:02 (3 of 3) | 4:24:55 · 4:23:55 · 4:20:07 (3 of 3) |
| steady 44 cadence.180+ | 104 s · 107 s · 85 s (3 of 3) | 103 s · 93 s · 98 s (3 of 3) |
| steady 44 cadence.max | **4:03** · 3:40 · 3:52 (2 of 3) | **4:53** · **4:16** · **5:50** (0 of 3) |
| steady 44 catalog.last | 231 of 231 levels; the last at 4:10:57, 84.237% · 231 of 231 levels; the last at 4:09:24, 83.153% · 231 of 231 levels; the last at 4:03:49, 81.571% (3 of 3) | 231 of 231 levels; the last at 4:11:23, 84.847% · 231 of 231 levels; the last at 4:10:29, 84.970% · 231 of 231 levels; the last at 4:07:39, 85.236% (3 of 3) |
| steady 44 novelty.median | 4:39 · 4:53 · 4:55 (3 of 3) | 4:52 · 4:55 · 5:00 (3 of 3) |
| steady 44 novelty.max | 13:46 · 12:53 · 13:12 (3 of 3) | 13:46 · 13:27 · 11:40 (3 of 3) |
| steady 44 milestone.gap | longest 12:13 (50% to 60%, 3:34:42 to 3:46:55); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 12:53 (50% to 60%, 3:33:39 to 3:46:31); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 11:54 (50% to 60%, 3:30:32 to 3:42:26); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) | longest 12:01 (100,000 to 200,000, 0:42:31 to 0:54:32); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 13:27 (50% to 60%, 3:33:11 to 3:46:38); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 11:53 (100,000 to 200,000, 0:42:05 to 0:53:58); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) |
| steady 44 milestone.floor | shortest 6:11 (1,250,000 to 1,500,000, 1:37:16 to 1:43:27) · shortest 6:23 (45% to 50%, 3:27:16 to 3:33:39) · shortest 6:08 (1,250,000 to 1,500,000, 1:33:16 to 1:39:24) (3 of 3) | shortest 6:11 (1,250,000 to 1,500,000, 1:37:16 to 1:43:27) · shortest 6:34 (45% to 50%, 3:26:37 to 3:33:11) · shortest 6:08 (1,250,000 to 1,500,000, 1:33:16 to 1:39:24) (3 of 3) |
| steady 44 payback.rise.seed | **0-30: 7:19; 30-60: 13:29; 60-90: 20:36; 90-120: 19:01; 120-150: 43:46; 150-180: 40:16; 180-210: 34:31; 210-240: 40:49** · **0-30: 6:38; 30-60: 11:22; 60-90: 18:32; 90-120: 17:41; 120-150: 31:09; 150-180: 44:05; 180-210: 40:18; 210-240: 46:47** · **0-30: 6:43; 30-60: 13:08; 60-90: 21:16; 90-120: 20:51; 120-150: 37:51; 150-180: 47:48; 180-210: 42:27; 210-240: 31:37** (0 of 3) | **0-30: 7:19; 30-60: 13:29; 60-90: 20:36; 90-120: 19:01; 120-150: 43:46; 150-180: 40:16; 180-210: 49:39; 210-240: 36:51** · **0-30: 6:38; 30-60: 11:22; 60-90: 18:32; 90-120: 17:41; 120-150: 31:09; 150-180: 44:05; 180-210: 37:31; 210-240: 49:13** · **0-30: 6:43; 30-60: 13:08; 60-90: 21:16; 90-120: 20:51; 120-150: 37:51; 150-180: 47:48; 180-210: 37:31; 210-240: 29:41** (0 of 3) |
| steady 44 payback.time | 41 bought, 27 chosen, 14 random; saving 0.0 s to 4.7 s a minute, median 1.5 s · 41 bought, 35 chosen, 6 random; saving 0.2 s to 5.1 s a minute, median 1.4 s · 41 bought, 33 chosen, 8 random; saving 0.2 s to 5.0 s a minute, median 1.1 s (3 of 3) | 41 bought, 25 chosen, 16 random; saving 0.0 s to 4.7 s a minute, median 1.5 s · 41 bought, 35 chosen, 6 random; saving 0.2 s to 5.1 s a minute, median 1.4 s · 41 bought, 33 chosen, 8 random; saving 0.2 s to 5.0 s a minute, median 1.3 s (3 of 3) |
| steady 44 tool.ahead.play | brush 3.27x, scraper 1.83x, vac 1.46x, Glazier 1.44x, fan with the Glazier 1.73x · brush 3.22x, scraper 1.80x, vac 1.92x, Glazier 1.46x, fan with the Glazier 2.07x · brush 3.11x, scraper 1.78x, vac 1.46x, Glazier 1.42x, fan with the Glazier 2.16x (3 of 3) | brush 3.27x, scraper 1.83x, vac 1.46x, Glazier 1.44x, fan with the Glazier 1.96x · brush 3.22x, scraper 1.80x, vac 1.92x, Glazier 1.46x, fan with the Glazier 2.25x · brush 3.11x, scraper 1.78x, vac 1.46x, Glazier 1.42x, fan with the Glazier 2.44x (3 of 3) |
| steady 44 tool.ahead.shift | **brush 4.03x, scraper 1.48x, vac 0.91x, Glazier 1.15x, fan with the Glazier 1.00x** · brush 3.95x, scraper 1.47x, vac 2.05x, Glazier 1.71x, fan with the Glazier 1.92x · **brush 3.91x, scraper 1.37x, vac 1.74x, Glazier 2.03x, fan with the Glazier 1.10x** (1 of 3) | **brush 4.03x, scraper 1.48x, vac 0.91x, Glazier 1.15x, fan with the Glazier 1.32x** · brush 3.95x, scraper 1.47x, vac 2.05x, Glazier 1.71x, fan with the Glazier 1.65x · brush 3.91x, scraper 1.37x, vac 1.74x, Glazier 2.03x, fan with the Glazier 1.86x (2 of 3) |
| steady 44 removal.rising.seed | **5 < 22 < 48 < 65 < 120 < 199 < 300 < 377 < 539 < 589 < 698 < 896 < 1088 < 1360 < 1717 < 1785 < 2134 < 2422 < 3034 < 3228 < 3852 < 3751 < 4707 < 5769 < 4723 < 7391 /s** · **5 < 22 < 47 < 66 < 117 < 202 < 286 < 367 < 524 < 501 < 706 < 886 < 1076 < 1461 < 1744 < 1785 < 2510 < 2606 < 2857 < 3292 < 3590 < 3592 < 5015 < 5708 < 4918 < 7341 /s** · 5 < 22 < 48 < 70 < 125 < 189 < 326 < 491 < 604 < 679 < 800 < 1082 < 1100 < 1374 < 1892 < 1923 < 2660 < 2811 < 2902 < 3121 < 3802 < 4197 < 4819 < 5438 < 6296 /s (1 of 3) | **5 < 22 < 48 < 65 < 120 < 199 < 300 < 377 < 539 < 589 < 698 < 896 < 1088 < 1360 < 1717 < 1785 < 2134 < 2422 < 3102 < 3057 < 4037 < 4069 < 4689 < 4963 < 5162 < 7110 /s** · **5 < 22 < 47 < 66 < 117 < 202 < 286 < 367 < 524 < 501 < 706 < 886 < 1076 < 1461 < 1744 < 1785 < 2510 < 2606 < 2857 < 3520 < 3656 < 3509 < 4619 < 5810 < 5315 < 6563 /s** · 5 < 22 < 48 < 70 < 125 < 189 < 326 < 491 < 604 < 679 < 800 < 1082 < 1100 < 1374 < 1892 < 1923 < 2660 < 2811 < 2902 < 3185 < 4026 < 4236 < 4478 < 5620 < 5701 /s (1 of 3) |
| steady 44 tickets.pace | 36 by 265:04, one every 6:42; 40 done · 36 by 264:47, one every 6:42; 40 done · 36 by 260:02, one every 6:37; 40 done (3 of 3) | 36 by 264:55, one every 6:43; 40 done · 36 by 263:55, one every 6:42; 40 done · 36 by 260:07, one every 6:36; 40 done (3 of 3) |
| steady 44 finds.pace | 24 by 265:04, one every 11:03 · **22 by 264:47, one every 12:02** · 24 by 260:02, one every 10:50 (2 of 3) | 24 by 264:55, one every 11:02 · 23 by 263:55, one every 11:28 · 23 by 260:07, one every 11:19 (3 of 3) |
| steady 44 loops.15 | longest gap 11:35 · longest gap 8:31 · longest gap 7:38 (3 of 3) | longest gap 11:35 · longest gap 8:31 · longest gap 8:31 (3 of 3) |
| steady 44 loops.45 | longest gap 12:13 · longest gap 10:00 · longest gap 11:54 (3 of 3) | longest gap 11:42 · longest gap 10:04 · longest gap 11:32 (3 of 3) |
| steady 44 stars.share | 161 by 265:04 (71%); 16 perks taken · 157 by 264:47 (69%); 16 perks taken · 162 by 260:02 (71%); 16 perks taken (3 of 3) | 161 by 264:55 (71%); 16 perks taken · 159 by 263:55 (70%); 16 perks taken · 160 by 260:07 (70%); 16 perks taken (3 of 3) |
| steady pooled payback.rise | 0-30: 7:02 (122); 30-60: 13:35 (106); 60-90: 19:13 (54); 90-120: 19:05 (71); 120-150: 38:36 (54); 150-180: 43:13 (61); 180-210: 38:49 (41); 210-240: 37:35 (70) · 0-30: 7:12 (122); 30-60: 12:59 (108); 60-90: 21:04 (52); 90-120: 19:00 (70); 120-150: 38:54 (55); 150-180: 40:02 (60); 180-210: 42:46 (44); 210-240: 41:35 (64) · **0-30: 7:12 (123); 30-60: 13:29 (107); 60-90: 21:01 (53); 90-120: 20:33 (72); 120-150: 35:19 (56); 150-180: 46:14 (59); 180-210: 45:25 (39); 210-240: 39:12 (65)** (2 of 3) | 0-30: 7:02 (122); 30-60: 13:35 (106); 60-90: 19:13 (54); 90-120: 19:05 (71); 120-150: 38:36 (54); 150-180: 43:13 (61); 180-210: 43:29 (43); 210-240: 37:20 (67) · 0-30: 7:12 (122); 30-60: 12:59 (108); 60-90: 21:04 (52); 90-120: 19:00 (70); 120-150: 38:54 (55); 150-180: 40:02 (60); 180-210: 37:44 (45); 210-240: 41:33 (64) · **0-30: 7:12 (123); 30-60: 13:29 (107); 60-90: 21:01 (53); 90-120: 20:33 (72); 120-150: 35:19 (56); 150-180: 46:14 (59); 180-210: 43:12 (40); 210-240: 40:50 (61)** (2 of 3) |
| steady pooled removal.rising | 5 < 22 < 51 < 69 < 125 < 210 < 297 < 427 < 542 < 577 < 756 < 997 < 1223 < 1444 < 1809 < 1940 < 2421 < 2827 < 2980 < 3385 < 3748 < 4085 < 4644 < 5510 < 5838 /s · 5 < 22 < 49 < 70 < 130 < 211 < 293 < 430 < 560 < 583 < 750 < 974 < 1202 < 1369 < 1783 < 1889 < 2553 < 2737 < 2869 < 3387 < 3648 < 3924 < 4913 < 5140 < 5624 /s · **5 < 21 < 50 < 70 < 127 < 205 < 303 < 455 < 529 < 592 < 735 < 961 < 1176 < 1389 < 1899 < 1882 < 2555 < 2888 < 2860 < 3184 < 3752 < 4179 < 4767 < 5129 < 5713 /s** (2 of 3) | 5 < 22 < 51 < 69 < 125 < 210 < 297 < 427 < 542 < 577 < 756 < 997 < 1223 < 1444 < 1809 < 1940 < 2421 < 2827 < 2994 < 3456 < 3852 < 4163 < 4643 < 5405 < 5779 /s · 5 < 22 < 49 < 70 < 130 < 211 < 293 < 430 < 560 < 583 < 750 < 974 < 1202 < 1369 < 1783 < 1889 < 2553 < 2737 < 2860 < 3374 < 3816 < 3907 < 4715 < 5413 < 5700 /s · **5 < 21 < 50 < 70 < 127 < 205 < 303 < 455 < 529 < 592 < 735 < 961 < 1176 < 1389 < 1899 < 1882 < 2555 < 2888 < 2872 < 3347 < 3764 < 3946 < 4386 < 5370 < 5876 /s** (2 of 3) |
| expert 11 finish | 3:24:06 | 3:24:33 |
| expert 22 finish | 3:29:05 | 3:27:53 |
| expert 33 finish | 3:30:27 | 3:29:12 |
| expert 44 finish | 3:26:54 | 3:27:38 |
| casual house finish | 6:16:49 | 6:18:01 |
| casual 11 finish | 6:18:59 | 6:14:41 |
| casual 22 finish | 6:17:51 | 6:19:35 |
| casual 33 finish | 6:23:36 | 6:18:50 |
| casual 44 finish | 6:18:29 | 6:17:44 |
| best house finish | 4:21:19 | 4:20:27 |
| best 11 finish | 4:24:20 | 4:23:46 |
| best 22 finish | 4:22:46 | 4:22:59 |
| best 33 finish | 4:24:35 | 4:21:16 |
| best 44 finish | 4:27:10 | 4:25:07 |
| cheapest house finish | 4:38:52 | 4:36:14 |
| cheapest 11 finish | 4:44:55 | 4:40:33 |
| cheapest 22 finish | 4:42:13 | 4:41:07 |
| cheapest 33 finish | 4:33:58 | 4:30:40 |
| cheapest 44 finish | 4:40:29 | 4:39:07 |
| random house finish | 4:43:36 · 4:38:46 · 4:40:29 | 4:40:55 · 4:39:59 · 4:37:25 |
| random 11 finish | 4:44:28 · 4:41:56 · 4:41:35 | 4:42:48 · 4:39:09 · 4:39:41 |
| random 22 finish | 4:39:45 · 4:37:59 · 4:36:04 | 4:50:34 · 4:34:57 · 4:33:40 |
| random 33 finish | 4:37:27 · 4:41:49 · 4:41:09 | 4:35:32 · 4:40:21 · 4:42:20 |
| random 44 finish | 4:37:42 · 4:36:18 · 4:39:01 | 4:37:54 · 4:34:02 · 4:33:44 |
| saver house finish | 4:26:20 · 4:17:58 · 4:23:09 | 4:23:20 · 4:18:36 · 4:20:43 |
| saver 11 finish | 4:31:56 · 4:23:10 · 4:20:19 | 4:31:07 · 4:23:42 · 4:19:50 |
| saver 22 finish | 4:27:14 · 4:24:29 · 4:27:43 | 4:25:11 · 4:21:24 · 4:28:09 |
| saver 33 finish | 4:22:35 · 4:22:16 · 4:26:58 | 4:20:52 · 4:22:25 · 4:23:55 |
| saver 44 finish | 4:23:04 · 4:27:11 · 4:23:59 | 4:24:17 · 4:27:34 · 4:22:16 |
| rusher house finish | 4:24:42 · 4:13:23 · 4:16:53 | 4:20:31 · 4:16:47 · 4:18:15 |
| rusher 11 finish | 4:22:53 · 4:34:55 · 4:24:47 | 4:22:42 · 4:22:54 · 4:17:49 |
| rusher 22 finish | 4:19:47 · 4:31:55 · 4:21:18 | 4:20:41 · 4:29:59 · 4:23:37 |
| rusher 33 finish | 4:18:28 · 4:22:53 · 4:20:59 | 4:17:25 · 4:16:12 · 4:19:37 |
| rusher 44 finish | 4:27:43 · 4:23:59 · 4:23:37 | 4:22:23 · 4:22:03 · 4:23:54 |
| nocrew house finish | 7:24:34 · 8:08:44 · 7:53:10 | 7:41:36 · 7:52:56 · 8:21:57 |
| nocrew 11 finish | 7:13:02 · 7:23:02 · 7:24:33 | 7:05:39 · 7:54:03 · 7:13:01 |
| nocrew 22 finish | 7:51:26 · 7:27:35 · 7:10:34 | 7:23:22 · 7:05:22 · 8:19:38 |
| nocrew 33 finish | 7:37:45 · 7:09:34 · 7:30:51 | 7:58:41 · 7:03:31 · 7:46:23 |
| nocrew 44 finish | 7:15:43 · 7:20:40 · 8:14:08 | 7:30:18 · 7:22:37 · 7:39:15 |
| completionist house finish | 4:26:39 · 4:14:40 · 4:18:26 | 4:24:24 · 4:14:16 · 4:17:12 |
| completionist 11 finish | 4:17:44 · 4:21:25 · 4:19:02 | 4:16:11 · 4:19:50 · 4:15:52 |
| completionist 22 finish | 4:21:28 · 4:22:07 · 4:17:56 | 4:19:17 · 4:22:37 · 4:17:29 |
| completionist 33 finish | 4:20:32 · 4:25:16 · 4:17:11 | 4:19:20 · 4:18:47 · 4:15:25 |
| completionist 44 finish | 4:16:25 · 4:24:35 · 4:18:40 | 4:14:50 · 4:21:03 · 4:18:11 |
