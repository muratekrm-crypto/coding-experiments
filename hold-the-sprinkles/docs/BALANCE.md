# Balance report

Written by `npm run balance` (tools/balance/run.ts). The model players of docs/SPEC.md ("Pacing and balance bands") play the real simulation core; nothing here is estimated by hand.

- Horizon: **the whole game**. Every run goes to the bell; one that has not rung it is cut off at 5:30:00 (the reference and the expert), 7:00:00 (the casual player) or 10:00:00 (the policies of the matrix), past the latest finish its band allows (D158).
- Seeds: house, 11, 22, 33, 44. Model players: steady, expert, casual. Policies of the matrix: best, cheapest, random, saver, rusher, nocrew, manager, completionist.
- Two of three (D237): every player whose run depends on its coin (steady, random, saver, rusher, nocrew, manager, completionist) plays draws 0, 1, 2 of its coin on every seed, and a band judged on one seed's run is met there when at least two of that seed's three runs meet it; a band read on the seeds pooled is pooled at each draw and met when at least two of the three draws' pools meet it. The players that flip no coin (expert, casual, best, cheapest) play one run, which is every draw of theirs; a finishing band sets it against each of the reference's three runs.
- Gated bands: **all met on every seed**. A few rows are shown and fail nothing, marked *(reported)*: the reasons are under the first table.
- Read one run at a time, without the two of three and without the pools, 2 of the 15 reference runs meet every band: 11 miss the removal rate's rise, 5 the payback medians' rise, 6 one of the other bands (each in bold in the first table). Both ways of judging are the answers of the person who gave the brief (D216, D228, D237).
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
| share removed at 1:00 between 0.6% and 1.6% | 0.899% · 0.956% · 0.934% (3 of 3) | 0.993% · 0.954% · 0.862% (3 of 3) | 0.839% · 0.836% · 0.892% (3 of 3) | 0.980% · 0.976% · 0.913% (3 of 3) | 0.889% · 0.839% · 0.908% (3 of 3) | met |
| share removed at 2:00 between 4% and 10% | 7.088% · 8.142% · 7.570% (3 of 3) | 8.083% · 8.447% · 8.017% (3 of 3) | 7.978% · 7.952% · 8.095% (3 of 3) | 8.015% · 8.656% · 7.111% (3 of 3) | 8.044% · 7.474% · 7.955% (3 of 3) | met |
| share removed at 3:00 between 18% and 34% | 26.427% · 29.517% · 27.737% (3 of 3) | 27.708% · 29.255% · 27.719% (3 of 3) | 28.210% · 28.831% · 29.434% (3 of 3) | 27.001% · 30.192% · 28.690% (3 of 3) | 28.201% · 28.526% · 29.774% (3 of 3) | met |
| share removed at 4:00 between 55% and 80% | 71.430% · 77.782% · 73.437% (3 of 3) | 72.951% · 77.110% · 74.581% (3 of 3) | 76.042% · 77.596% · 74.521% (3 of 3) | 73.729% · 79.271% · 76.931% (3 of 3) | 75.523% · 74.884% · 79.036% (3 of 3) | met |
| the finish (the bell) between 4:15 and 5:00 | 4:24:50 · 4:19:17 · 4:22:34 (3 of 3) | 4:23:46 · 4:19:31 · 4:24:34 (3 of 3) | 4:21:17 · 4:20:47 · 4:23:30 (3 of 3) | 4:23:27 · 4:18:55 · 4:22:18 (3 of 3) | 4:21:14 · 4:21:44 · 4:19:39 (3 of 3) | met |
| player's own work at least 40% of all sprinkles removed (crew and small moments included) in every 30-minute window | 56.5% (from 27 min) · 57.5% (from 27 min) · 55.6% (from 26 min) (3 of 3) | 57.1% (from 23 min) · 57.6% (from 24 min) · 55.4% (from 27 min) (3 of 3) | 57.2% (from 29 min) · 57.1% (from 27 min) · 60.3% (from 25 min) (3 of 3) | 59.7% (from 23 min) · 58.3% (from 26 min) · 58.5% (from 28 min) (3 of 3) | 58.3% (from 28 min) · 58.3% (from 22 min) · 58.8% (from 25 min) (3 of 3) | met |
| median gap between purchases 60 s or less in the first 30 minutes | 33 s · 32 s · 32 s (3 of 3) | 34 s · 34 s · 34 s (3 of 3) | 34 s · 35 s · 35 s (3 of 3) | 33 s · 30 s · 32 s (3 of 3) | 33 s · 33 s · 31 s (3 of 3) | met |
| median gap between purchases 90 s or less from 0:30 to 3:00 | 54 s · 56 s · 55 s (3 of 3) | 54 s · 53 s · 56 s (3 of 3) | 55 s · 53 s · 53 s (3 of 3) | 54 s · 52 s · 55 s (3 of 3) | 56 s · 55 s · 53 s (3 of 3) | met |
| median gap between purchases 120 s or less from 3:00 until the catalog is bought out | 111 s · 101 s · 116 s (3 of 3) | 111 s · 119 s · 113 s (3 of 3) | 109 s · 113 s · 99 s (3 of 3) | 113 s · 116 s · 114 s (3 of 3) | 108 s · 106 s · 111 s (3 of 3) | met |
| longest gap between purchases until the catalog is bought out (shown; the 4-minute ceiling is held by the best-payback policy) *(reported)* | **4:12** · **4:14** · 3:33 (1 of 3) | 3:53 · **4:04** · 3:57 (2 of 3) | 3:41 · 3:41 · **4:24** (2 of 3) | **4:29** · 3:19 · **4:02** (1 of 3) | 3:44 · **4:18** · 3:53 (2 of 3) | not met on house, 33 (reported) |
| the catalog bought out, the last purchase between 75% and 92% of the donut | 231 of 231 levels; the last at 4:10:47, 83.065% · 231 of 231 levels; the last at 4:04:14, 82.517% · 231 of 231 levels; the last at 4:08:48, 83.068% (3 of 3) | 231 of 231 levels; the last at 4:12:05, 86.450% · 231 of 231 levels; the last at 4:05:53, 83.955% · 231 of 231 levels; the last at 4:08:37, 83.771% (3 of 3) | 231 of 231 levels; the last at 4:06:45, 83.027% · 231 of 231 levels; the last at 4:07:08, 85.033% · 231 of 231 levels; the last at 4:08:20, 83.121% (3 of 3) | 231 of 231 levels; the last at 4:07:05, 81.052% · 231 of 231 levels; the last at 4:03:58, 82.994% · 231 of 231 levels; the last at 4:07:45, 85.176% (3 of 3) | 231 of 231 levels; the last at 4:08:09, 84.350% · 231 of 231 levels; the last at 4:10:14, 86.615% · 231 of 231 levels; the last at 4:05:09, 83.983% (3 of 3) | met |
| something new: median gap 8 minutes or less | 5:10 · 4:53 · 4:27 (3 of 3) | 4:43 · 4:15 · 5:17 (3 of 3) | 5:13 · 5:12 · 5:17 (3 of 3) | 5:28 · 4:34 · 5:04 (3 of 3) | 5:08 · 4:39 · 4:27 (3 of 3) | met |
| something new: no gap longer than 15 minutes | 13:25 · 13:54 · 13:22 (3 of 3) | 13:59 · 14:51 · **15:34** (2 of 3) | 13:18 · 12:11 · 13:30 (3 of 3) | 13:25 · **15:34** · 14:27 (2 of 3) | 13:33 · 12:40 · **15:55** (2 of 3) | met |
| a milestone at least every 15 minutes until the countdown (the shortest gap shown beside) | longest 12:43 (300,000 to 500,000, 1:01:50 to 1:14:33); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 11:40 (16% to 20%, 2:28:00 to 2:39:39); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 11:51 (50% to 60%, 3:34:51 to 3:46:42); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) | longest 13:04 (20% to 25%, 2:41:59 to 2:55:03); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:03 (60% to 70%, 3:41:45 to 3:53:47); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 12:29 (16% to 20%, 2:29:30 to 2:41:59); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) | longest 13:05 (16% to 20%, 2:29:45 to 2:42:50); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:43 (100,000 to 200,000, 0:42:22 to 0:55:05); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 11:49 (16% to 20%, 2:28:42 to 2:40:31); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) | longest 12:50 (16% to 20%, 2:30:45 to 2:43:36); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 12:06 (20% to 25%, 2:37:59 to 2:50:05); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:03 (50% to 60%, 3:31:34 to 3:43:36); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) | longest 12:04 (100,000 to 200,000, 0:42:03 to 0:54:07); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 12:47 (100,000 to 200,000, 0:42:39 to 0:55:25); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 12:14 (16% to 20%, 2:28:10 to 2:40:23); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) | met |
| no gap under 5 minutes until the countdown where a threshold was chosen for the curve (the brief's own 1-2-5 rungs and tenths may come faster) | shortest 5:55 (1,250,000 to 1,500,000, 1:39:59 to 1:45:54) · shortest 6:09 (1,250,000 to 1,500,000, 1:34:41 to 1:40:50) · shortest 6:20 (40% to 45%, 3:21:07 to 3:27:27) (3 of 3) | shortest 5:49 (1,250,000 to 1,500,000, 1:36:50 to 1:42:39) · shortest 6:08 (45% to 50%, 3:24:10 to 3:30:18) · shortest 6:53 (45% to 50%, 3:27:09 to 3:34:02) (3 of 3) | shortest 6:12 (1,250,000 to 1,500,000, 1:36:28 to 1:42:40) · shortest 5:36 (40% to 45%, 3:18:09 to 3:23:44) · shortest 6:43 (1,250,000 to 1,500,000, 1:35:12 to 1:41:55) (3 of 3) | shortest 6:34 (1,250,000 to 1,500,000, 1:36:00 to 1:42:34) · shortest 6:32 (1,250,000 to 1,500,000, 1:33:27 to 1:39:59) · shortest 6:11 (40% to 45%, 3:18:41 to 3:24:52) (3 of 3) | shortest 6:29 (1,250,000 to 1,500,000, 1:34:04 to 1:40:33) · shortest 6:30 (1,250,000 to 1,500,000, 1:37:49 to 1:44:19) · shortest 6:26 (45% to 50%, 3:23:22 to 3:29:48) (3 of 3) | met |
| no payback under 20 s at purchase | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 94.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | 77.9 s · 77.9 s · 77.9 s (3 of 3) | met |
| median payback a minute or two at the start (first 5 minutes) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · **4:07** · 97.4 s (2 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | 97.4 s · 97.4 s · 97.4 s (3 of 3) | met |
| median payback rises smoothly by half hour (none more than a fifth below the highest before it), to no more than about 40 minutes (at most 44), on this seed alone (shown: the matrix gates the five seeds pooled, D216) *(reported)* | 0-30: 7:27; 30-60: 12:27; 60-90: 16:58; 90-120: 16:40; 120-150: 37:23; 150-180: 39:30; 180-210: 38:50; 210-240: 40:30 · 0-30: 7:34; 30-60: 13:19; 60-90: 21:08; 90-120: 20:39; 120-150: 34:03; 150-180: 34:27; 180-210: 41:53; 210-240: 40:49 · **0-30: 6:44; 30-60: 13:58; 60-90: 19:21; 90-120: 18:20; 120-150: 32:16; 150-180: 45:34; 180-210: 35:26; 210-240: 40:45** (2 of 3) | 0-30: 6:57; 30-60: 14:01; 60-90: 20:38; 90-120: 20:03; 120-150: 31:32; 150-180: 41:04; 180-210: 38:39; 210-240: 43:44 · 0-30: 8:12; 30-60: 13:45; 60-90: 22:51; 90-120: 18:53; 120-150: 35:07; 150-180: 37:26; 180-210: 42:34; 210-240: 36:02 · 0-30: 7:30; 30-60: 16:29; 60-90: 21:15; 90-120: 20:10; 120-150: 36:03; 150-180: 41:37; 180-210: 41:24; 210-240: 40:43 (3 of 3) | 0-30: 6:43; 30-60: 11:43; 60-90: 18:55; 90-120: 18:13; 120-150: 32:19; 150-180: 43:36; 180-210: 43:39; 210-240: 39:14 · **0-30: 7:11; 30-60: 13:23; 60-90: 20:31; 90-120: 19:10; 120-150: 28:48; 150-180: 36:58; 180-210: 50:29; 210-240: 42:11** · 0-30: 7:03; 30-60: 13:19; 60-90: 20:45; 90-120: 18:12; 120-150: 27:49; 150-180: 29:27; 180-210: 36:33; 210-240: 41:55 (2 of 3) | **0-30: 7:16; 30-60: 15:09; 60-90: 19:19; 90-120: 19:19; 120-150: 33:43; 150-180: 37:21; 180-210: 25:06; 210-240: 42:21** · **0-30: 6:57; 30-60: 13:02; 60-90: 21:05; 90-120: 17:17; 120-150: 27:16; 150-180: 33:50; 180-210: 49:56; 210-240: 37:39** · **0-30: 8:01; 30-60: 13:21; 60-90: 20:38; 90-120: 20:49; 120-150: 32:08; 150-180: 34:32; 180-210: 45:37; 210-240: 39:39** (0 of 3) | 0-30: 7:19; 30-60: 12:53; 60-90: 22:13; 90-120: 18:59; 120-150: 38:45; 150-180: 38:47; 180-210: 38:44; 210-240: 41:14 · 0-30: 6:38; 30-60: 13:19; 60-90: 20:24; 90-120: 17:24; 120-150: 26:50; 150-180: 28:11; 180-210: 37:46; 210-240: 32:43 · 0-30: 6:43; 30-60: 12:58; 60-90: 20:48; 90-120: 21:59; 120-150: 27:36; 150-180: 35:33; 180-210: 37:28; 210-240: 35:11 (3 of 3) | not met on 33 (reported) |
| no level over 3x the median payback of its half hour | 0 of 123 · 0 of 125 · 0 of 123 (3 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | **1 of 123: ride.deck 1 at 151:37 3.9x** · 0 of 123 · 0 of 123 (2 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | 0 of 123 · 0 of 123 · 0 of 123 (3 of 3) | met |
| the tweezers' own levels bought with no payback in view, judged by what they pay a player who plucks without a pause: none over 3x the median payback of its half hour (bought so late that they pay back in under 20 s: told, not judged) | 0 of 12; the slowest tweezers.speed 4 at 60:32 43:16, 2.6x · 0 of 10; the slowest tweezers.speed 3 at 41:46 29:23, 2.2x; under 20 s tweezers.multi 2 at 186:05 0:15, 0.0x, tweezers.multi 1 at 181:45 0:04, 0.0x · 0 of 12; the slowest tweezers.speed 3 at 46:21 29:23, 2.1x (3 of 3) | 0 of 12; the slowest paper.premium 1 at 44:22 4:30, 0.3x · 0 of 12; the slowest tweezers.speed 4 at 71:07 38:27, 1.7x · 0 of 12; the slowest tweezers.speed 4 at 77:14 20:31, 1.0x (3 of 3) | **1 of 12: tweezers.speed 5 at 80:59 57:51, 3.1x** · 0 of 12; the slowest tweezers.speed 3 at 46:32 29:58, 2.2x · 0 of 12; the slowest tweezers.speed 3 at 44:44 29:58, 2.3x (2 of 3) | 0 of 12; the slowest tweezers.speed 4 at 61:37 43:16, 2.2x · 0 of 12; the slowest tweezers.speed 3 at 45:12 29:23, 2.3x · 0 of 12; the slowest tweezers.speed 5 at 98:43 32:32, 1.6x; under 20 s tweezers.multi 2 at 174:51 0:16, 0.0x (3 of 3) | 0 of 12; the slowest tweezers.speed 3 at 51:47 26:26, 2.1x · 0 of 12; the slowest tweezers.speed 3 at 47:29 29:23, 2.2x · 0 of 12; the slowest tweezers.speed 3 at 44:40 29:23, 2.3x (3 of 3) | met |
| levels whose worth is the player's own time (friction, the hookup) are not judged by payback; their card shows the seconds a minute they save (bought; chosen and random-fifth buys; saved at purchase) *(reported)* | 41 bought, 33 chosen, 8 random; saving 0.1 s to 6.0 s a minute, median 1.9 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 4.8 s a minute, median 1.4 s · 41 bought, 32 chosen, 9 random; saving 0.1 s to 3.9 s a minute, median 1.1 s (3 of 3) | 41 bought, 31 chosen, 10 random; saving 0.2 s to 4.9 s a minute, median 1.6 s · 41 bought, 28 chosen, 13 random; saving 0.1 s to 3.9 s a minute, median 1.5 s · 41 bought, 34 chosen, 7 random; saving 0.2 s to 3.9 s a minute, median 1.3 s (3 of 3) | 41 bought, 31 chosen, 10 random; saving 0.2 s to 3.9 s a minute, median 1.6 s · 41 bought, 30 chosen, 11 random; saving 0.0 s to 5.7 s a minute, median 1.2 s · 41 bought, 28 chosen, 13 random; saving 0.2 s to 4.3 s a minute, median 1.0 s (3 of 3) | 41 bought, 30 chosen, 11 random; saving 0.2 s to 4.0 s a minute, median 1.4 s · 41 bought, 30 chosen, 11 random; saving 0.2 s to 5.1 s a minute, median 1.2 s · 41 bought, 34 chosen, 7 random; saving 0.1 s to 4.0 s a minute, median 1.5 s (3 of 3) | 41 bought, 27 chosen, 14 random; saving 0.0 s to 4.2 s a minute, median 1.3 s · 41 bought, 33 chosen, 8 random; saving 0.3 s to 5.1 s a minute, median 1.6 s · 41 bought, 31 chosen, 10 random; saving 0.1 s to 5.0 s a minute, median 1.5 s (3 of 3) | met |
| levels bought with no payback in view (what they raise had no part in the last two minutes, or it would take longer than a whole game) are random buys only | 12 bought: paper.premium 1 at 39:53 (random), tweezers.speed 3 at 46:47 (random), paper.premium 2 at 57:17 (random), tweezers.speed 4 at 60:32 (random), paper.premium 3 at 92:08 (random), tweezers.multi 1 at 92:38 (random), tweezers.speed 5 at 116:53 (random), paper.premium 4 at 119:44 (random), tweezers.multi 2 at 128:03 (random), tweezers.multi 3 at 139:29 (random), paper.premium 5 at 153:51 (random), tweezers.speed 6 at 167:34 (random) · 10 bought: paper.premium 1 at 39:05 (random), tweezers.speed 3 at 41:46 (random), paper.premium 2 at 78:31 (random), paper.premium 3 at 83:33 (random), tweezers.speed 4 at 111:03 (random), paper.premium 4 at 126:50 (random), paper.premium 5 at 176:40 (random), tweezers.multi 1 at 181:45 (random), tweezers.multi 2 at 186:05 (random), tweezers.speed 5 at 186:05 (random) · 12 bought: paper.premium 1 at 45:18 (random), tweezers.speed 3 at 46:21 (random), paper.premium 2 at 54:53 (random), paper.premium 3 at 68:14 (random), tweezers.speed 4 at 79:42 (random), tweezers.multi 1 at 81:31 (random), tweezers.speed 5 at 93:27 (random), tweezers.multi 2 at 93:27 (random), tweezers.multi 3 at 108:25 (random), paper.premium 4 at 143:59 (random), tweezers.speed 6 at 157:41 (random), paper.premium 5 at 157:41 (random) (3 of 3) | 12 bought: paper.premium 1 at 44:22 (random), tweezers.speed 3 at 84:32 (random), paper.premium 2 at 113:41 (random), tweezers.speed 4 at 140:51 (random), tweezers.multi 1 at 141:44 (random), paper.premium 3 at 153:43 (random), tweezers.multi 2 at 156:35 (random), paper.premium 4 at 157:05 (random), paper.premium 5 at 170:11 (random), tweezers.multi 3 at 172:11 (random), tweezers.speed 5 at 174:50 (random), tweezers.speed 6 at 188:10 (random) · 12 bought: paper.premium 1 at 45:07 (random), paper.premium 2 at 52:18 (random), tweezers.speed 3 at 53:19 (random), tweezers.speed 4 at 71:07 (random), tweezers.multi 1 at 75:11 (random), paper.premium 3 at 75:41 (random), tweezers.speed 5 at 77:50 (random), tweezers.multi 2 at 83:47 (random), tweezers.multi 3 at 107:58 (random), paper.premium 4 at 122:22 (random), tweezers.speed 6 at 147:13 (random), paper.premium 5 at 155:25 (random) · 12 bought: paper.premium 1 at 48:51 (random), paper.premium 2 at 64:58 (random), tweezers.speed 3 at 76:29 (random), tweezers.speed 4 at 77:14 (random), tweezers.multi 1 at 78:15 (random), paper.premium 3 at 98:43 (random), tweezers.speed 5 at 98:43 (random), tweezers.multi 2 at 113:39 (random), tweezers.multi 3 at 114:39 (random), paper.premium 4 at 122:35 (random), tweezers.speed 6 at 145:44 (random), paper.premium 5 at 149:31 (random) (3 of 3) | 12 bought: paper.premium 1 at 40:28 (random), tweezers.speed 3 at 45:15 (random), paper.premium 2 at 57:55 (random), tweezers.speed 4 at 66:27 (random), tweezers.multi 1 at 66:57 (random), tweezers.speed 5 at 80:59 (random), paper.premium 3 at 86:14 (random), tweezers.multi 2 at 95:22 (random), tweezers.multi 3 at 118:58 (random), tweezers.speed 6 at 118:58 (random), paper.premium 4 at 145:48 (random), paper.premium 5 at 160:35 (random) · 12 bought: paper.premium 1 at 41:00 (random), tweezers.speed 3 at 46:32 (random), paper.premium 2 at 55:13 (random), tweezers.speed 4 at 77:34 (random), paper.premium 3 at 91:17 (random), tweezers.multi 1 at 101:08 (random), tweezers.speed 5 at 101:44 (random), tweezers.multi 2 at 111:03 (random), paper.premium 4 at 122:23 (random), tweezers.multi 3 at 153:33 (random), tweezers.speed 6 at 153:33 (random), paper.premium 5 at 161:52 (random) · 12 bought: paper.premium 1 at 41:44 (random), tweezers.speed 3 at 44:44 (random), paper.premium 2 at 58:56 (random), tweezers.speed 4 at 60:34 (random), tweezers.multi 1 at 71:34 (random), paper.premium 3 at 77:57 (random), tweezers.speed 5 at 79:18 (random), tweezers.multi 2 at 86:59 (random), tweezers.multi 3 at 99:39 (random), tweezers.speed 6 at 122:06 (random), paper.premium 4 at 150:45 (random), paper.premium 5 at 171:53 (random) (3 of 3) | 12 bought: paper.premium 1 at 41:35 (random), paper.premium 2 at 42:58 (random), tweezers.speed 3 at 50:49 (random), tweezers.speed 4 at 61:37 (random), paper.premium 3 at 67:57 (random), tweezers.multi 1 at 91:36 (random), tweezers.speed 5 at 94:14 (random), tweezers.multi 2 at 108:51 (random), tweezers.multi 3 at 118:16 (random), tweezers.speed 6 at 118:16 (random), paper.premium 4 at 131:32 (random), paper.premium 5 at 131:32 (random) · 12 bought: paper.premium 1 at 42:07 (random), tweezers.speed 3 at 45:12 (random), paper.premium 2 at 53:59 (random), paper.premium 3 at 64:20 (random), tweezers.speed 4 at 87:08 (random), tweezers.multi 1 at 96:13 (random), tweezers.multi 2 at 105:48 (random), tweezers.multi 3 at 109:05 (random), paper.premium 4 at 146:06 (random), tweezers.speed 5 at 148:57 (random), paper.premium 5 at 169:21 (random), tweezers.speed 6 at 175:03 (random) · 12 bought: paper.premium 1 at 40:19 (random), paper.premium 2 at 53:50 (random), paper.premium 3 at 82:43 (random), tweezers.speed 3 at 82:43 (random), tweezers.speed 4 at 84:49 (random), tweezers.multi 1 at 91:25 (random), tweezers.speed 5 at 98:43 (random), paper.premium 4 at 157:04 (random), paper.premium 5 at 169:20 (random), tweezers.multi 2 at 174:51 (random), tweezers.multi 3 at 174:51 (random), tweezers.speed 6 at 174:51 (random) (3 of 3) | 12 bought: paper.premium 1 at 40:00 (random), tweezers.speed 3 at 51:47 (random), paper.premium 2 at 79:32 (random), tweezers.speed 4 at 94:25 (random), tweezers.multi 1 at 94:55 (random), tweezers.multi 2 at 99:10 (random), paper.premium 3 at 99:52 (random), tweezers.speed 5 at 104:14 (random), tweezers.multi 3 at 119:51 (random), paper.premium 4 at 130:33 (random), tweezers.speed 6 at 141:09 (random), paper.premium 5 at 155:36 (random) · 12 bought: paper.premium 1 at 37:57 (random), tweezers.speed 3 at 47:29 (random), paper.premium 2 at 80:50 (random), tweezers.speed 4 at 82:19 (random), tweezers.multi 1 at 91:06 (random), tweezers.speed 5 at 91:06 (random), paper.premium 3 at 98:28 (random), tweezers.multi 2 at 102:27 (random), tweezers.multi 3 at 111:48 (random), tweezers.speed 6 at 156:51 (random), paper.premium 4 at 158:20 (random), paper.premium 5 at 165:50 (random) · 12 bought: paper.premium 1 at 44:15 (random), tweezers.speed 3 at 44:40 (random), paper.premium 2 at 79:28 (random), tweezers.speed 4 at 85:36 (random), paper.premium 3 at 86:07 (random), tweezers.multi 1 at 105:47 (random), tweezers.speed 5 at 106:17 (random), tweezers.multi 2 at 107:19 (random), tweezers.multi 3 at 109:51 (random), tweezers.speed 6 at 110:54 (random), paper.premium 4 at 119:55 (random), paper.premium 5 at 155:03 (random) (3 of 3) | met |
| a new tool opens about 1.5 times ahead of the tool in use: its work rate as it opens against the old tool's with the levels owned then (the fan: with the Glazier against the Glazier alone), at least 1.35 | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x (3 of 3) | met |
| never behind it in play: what the new tool takes a second at work in the 5 minutes after the minute it opens in, against the old tool in the 5 before, at least 1 (each at work 30 s or more) | brush 3.21x, scraper 2.57x, vac 1.59x, Glazier 1.40x, fan with the Glazier 1.92x · brush 3.24x, scraper 1.84x, vac 1.56x, Glazier 1.53x, fan with the Glazier 2.13x · brush 3.15x, scraper 2.19x, vac 1.86x, Glazier 1.41x, fan with the Glazier 2.18x (3 of 3) | brush 3.23x, scraper 2.02x, vac 2.07x, Glazier 1.31x, fan with the Glazier 1.69x · brush 3.31x, scraper 1.72x, vac 1.53x, Glazier 1.42x, fan with the Glazier 2.16x · brush 3.17x, scraper 1.58x, vac 1.61x, Glazier 1.28x, fan with the Glazier 3.01x (3 of 3) | brush 3.27x, scraper 1.77x, vac 1.90x, Glazier 1.27x, fan with the Glazier 2.13x · brush 3.14x, scraper 2.12x, vac 1.36x, Glazier 1.37x, fan with the Glazier 1.95x · brush 3.12x, scraper 2.13x, vac 1.38x, Glazier 1.33x, fan with the Glazier 1.58x (3 of 3) | brush 3.19x, scraper 1.99x, vac 1.57x, Glazier 1.46x, fan with the Glazier 2.09x · brush 3.28x, scraper 1.87x, vac 1.56x, Glazier 1.36x, fan with the Glazier 1.76x · brush 3.35x, scraper 2.19x, vac 1.78x, Glazier 1.33x, fan with the Glazier 2.05x (3 of 3) | brush 3.27x, scraper 1.70x, vac 1.83x, Glazier 1.24x, fan with the Glazier 1.81x · brush 3.22x, scraper 1.63x, vac 1.57x, Glazier 1.30x, fan with the Glazier 1.83x · brush 3.11x, scraper 1.75x, vac 1.46x, Glazier 1.43x, fan with the Glazier 2.03x (3 of 3) | met |
| the player's own removal a second of the shift, 5 minutes from two minutes after an opening against the 5 before, at least 1.35 (D36's reading: those minutes hold the shopping, the map and the first trips as well, and chance moves it by a fifth either way) *(reported)* | brush 3.88x, scraper 1.51x, vac 1.73x, Glazier 1.71x, fan with the Glazier 1.58x · **brush 3.97x, scraper 1.29x, vac 1.69x, Glazier 1.18x, fan with the Glazier 2.18x** · **brush 4.60x, scraper 1.65x, vac 1.99x, Glazier 1.61x, fan with the Glazier 1.16x** (1 of 3) | **brush 3.93x, scraper 1.77x, vac 2.77x, Glazier 1.20x, fan with the Glazier 1.32x** · brush 4.78x, scraper 1.56x, vac 1.70x, Glazier 1.46x, fan with the Glazier 1.99x · **brush 3.95x, scraper 1.25x, vac 1.66x, Glazier 1.66x, fan with the Glazier 1.63x** (1 of 3) | **brush 3.93x, scraper 1.54x, vac 2.02x, Glazier 1.27x, fan with the Glazier 1.55x** · **brush 4.36x, scraper 1.76x, vac 1.34x, Glazier 1.36x, fan with the Glazier 1.63x** · **brush 3.92x, scraper 1.49x, vac 1.49x, Glazier 1.38x, fan with the Glazier 1.32x** (0 of 3) | **brush 4.11x, scraper 1.84x, vac 1.64x, Glazier 1.51x, fan with the Glazier 1.34x** · **brush 3.91x, scraper 1.75x, vac 1.69x, Glazier 1.50x, fan with the Glazier 1.27x** · **brush 4.41x, scraper 1.59x, vac 1.68x, Glazier 1.50x, fan with the Glazier 1.04x** (0 of 3) | **brush 4.03x, scraper 1.28x, vac 1.90x, Glazier 1.48x, fan with the Glazier 1.39x** · **brush 3.95x, scraper 1.31x, vac 1.43x, Glazier 1.47x, fan with the Glazier 1.24x** · brush 3.91x, scraper 1.43x, vac 1.35x, Glazier 1.43x, fan with the Glazier 1.53x (1 of 3) | not met on house, 11, 22, 33, 44 (reported) |
| removal rate rises from each ten-minute window to the next until Last Call, on this seed alone (shown: the matrix gates the five seeds pooled, D228) *(reported)* | **5 < 21 < 52 < 72 < 131 < 190 < 242 < 337 < 507 < 528 < 686 < 941 < 1196 < 1251 < 1753 > 1606 < 2081 < 2239 < 2812 < 3381 < 3610 > 3501 < 4866 < 5393 < 5511 < 7435 /s** · **5 < 21 < 52 < 70 < 142 < 211 < 317 < 448 < 546 < 616 < 767 < 1069 < 1332 < 1499 < 1555 < 1930 < 2158 < 2717 < 2890 < 3509 < 3940 < 4430 > 4360 < 6143 > 6060 /s** · **5 < 21 < 50 < 69 < 135 < 210 < 270 < 452 < 542 > 528 < 685 < 997 < 1224 < 1233 < 1590 < 1665 < 2383 < 2465 < 2971 < 2983 < 4142 > 3792 < 4747 < 5294 < 5676 < 7370 /s** (0 of 3) | 5 < 22 < 53 < 70 < 144 < 226 < 252 < 389 < 539 < 604 < 797 < 1132 < 1175 < 1461 < 1478 < 1673 < 2056 < 2432 < 2837 < 3502 < 3751 < 3877 < 4444 < 5278 < 5744 < 6858 /s · 5 < 23 < 52 < 75 < 130 < 215 < 309 < 483 < 568 < 585 < 849 < 1129 < 1167 < 1277 < 1597 < 1884 < 2239 < 2731 < 2964 < 3714 < 4029 < 4436 < 4464 < 5448 < 6794 /s · **5 < 22 < 52 < 73 < 117 < 184 < 306 < 480 < 557 > 536 < 888 < 980 < 1322 < 1342 < 1546 < 1761 < 2069 < 2276 < 3143 < 3384 < 3429 < 3997 < 4941 < 5642 > 5631 < 6409 /s** (2 of 3) | **5 < 22 < 49 < 66 < 114 < 184 < 271 < 452 < 554 < 591 < 777 < 1094 < 1180 < 1457 < 1591 > 1503 < 2251 < 2611 < 3013 < 3661 > 3623 < 4015 < 4877 < 5857 < 5901 < 6379 /s** · **5 < 20 < 47 < 70 < 115 < 181 < 314 < 471 < 577 < 596 < 689 < 1079 < 1104 < 1435 < 1680 < 1794 < 2305 < 2615 < 3037 < 3742 < 4057 < 4138 < 4550 < 6009 > 5251 /s** · **5 < 22 < 47 < 69 < 125 < 198 < 306 < 460 < 564 < 581 < 794 < 1065 < 1156 < 1473 < 1676 < 1830 < 2347 < 2691 < 2967 < 3222 < 3620 < 4173 > 4116 < 5511 > 5442 < 6549 /s** (0 of 3) | **5 < 24 < 51 < 70 < 135 < 228 < 251 < 435 < 560 < 577 < 778 < 1082 < 1117 < 1259 < 1650 > 1608 < 2123 < 2184 < 2956 < 3174 < 3957 > 3611 < 5429 > 5341 < 5950 < 7070 /s** · 5 < 25 < 49 < 72 < 137 < 223 < 311 < 488 < 573 < 619 < 856 < 1174 < 1232 < 1567 < 1622 < 1950 < 2179 < 2727 < 2950 < 3505 < 3648 < 4802 < 5056 < 5737 < 6195 /s · **5 < 20 < 54 < 69 < 129 < 202 < 283 < 450 < 475 < 538 < 668 < 830 < 1359 < 1412 < 1901 > 1777 < 2274 < 2575 < 2823 < 3684 < 4051 > 3968 < 5270 < 5462 < 5759 < 5836 /s** (1 of 3) | **5 < 22 < 48 < 69 < 121 < 201 < 289 < 475 < 605 < 621 < 797 < 959 < 1196 < 1314 < 1644 < 1805 < 2016 < 2579 < 3129 > 3115 < 3689 < 4104 < 5133 < 5609 < 5952 < 6578 /s** · **5 < 22 < 47 < 67 < 106 < 192 < 285 < 382 < 543 < 565 < 700 < 1000 < 1198 < 1410 < 1746 > 1683 < 2330 < 2657 < 2943 < 3304 < 3587 < 4097 < 4765 < 5576 < 6027 < 6687 /s** · 5 < 22 < 48 < 68 < 125 < 207 < 306 < 483 < 570 < 593 < 782 < 956 < 1272 < 1489 < 1725 < 1782 < 2293 < 2864 < 3065 < 3429 < 4175 < 4217 < 4739 < 6169 < 6582 /s (1 of 3) | not met on house, 22, 33, 44 (reported) |
| an order ticket about every 5 to 8 minutes (the deck after the tutorial, as each first prints) | 36 by 264:50, one every 6:45; 40 done · 36 by 259:17, one every 6:35; 40 done · 36 by 262:34, one every 6:43; 40 done (3 of 3) | 36 by 263:46, one every 6:44; 39 done · 36 by 259:31, one every 6:37; 40 done · 36 by 264:34, one every 6:41; 40 done (3 of 3) | 36 by 261:17, one every 6:38; 40 done · 36 by 260:47, one every 6:36; 40 done · 36 by 263:30, one every 6:41; 40 done (3 of 3) | 36 by 263:27, one every 6:43; 40 done · 36 by 258:55, one every 6:33; 40 done · 36 by 262:18, one every 6:36; 40 done (3 of 3) | 36 by 261:14, one every 6:40; 40 done · 36 by 261:44, one every 6:41; 40 done · 36 by 259:39, one every 6:34; 40 done (3 of 3) | met |
| a find, on average, every 10 to 12 minutes for a player who uses the fork (over the whole run) | **22 by 264:50, one every 12:02** · 23 by 259:17, one every 11:16 · 24 by 262:34, one every 10:56 (2 of 3) | 24 by 263:46, one every 10:59 · 24 by 259:31, one every 10:49 · 24 by 264:34, one every 11:01 (3 of 3) | 23 by 261:17, one every 11:22 · 25 by 260:47, one every 10:26 · 22 by 263:30, one every 11:59 (3 of 3) | 22 by 263:27, one every 11:58 · 22 by 258:55, one every 11:46 · 23 by 262:18, one every 11:24 (3 of 3) | 24 by 261:14, one every 10:53 · 24 by 261:44, one every 10:54 · 23 by 259:39, one every 11:17 (3 of 3) | met |
| every 15 minutes hold a closed loop bigger than a tile (ticket, find, milestone, tool, zone) | longest gap 10:41 · longest gap 9:27 · longest gap 9:01 (3 of 3) | longest gap 9:00 · longest gap 11:17 · longest gap 8:33 (3 of 3) | longest gap 8:25 · longest gap 7:44 · longest gap 11:49 (3 of 3) | longest gap 7:41 · longest gap 7:32 · longest gap 7:03 (3 of 3) | longest gap 10:37 · longest gap 10:41 · longest gap 10:20 (3 of 3) | met |
| every 45 minutes hold a milestone, a new tool or a finished zone | longest gap 11:01 · longest gap 11:30 · longest gap 11:51 (3 of 3) | longest gap 12:44 · longest gap 11:17 · longest gap 12:06 (3 of 3) | longest gap 11:52 · longest gap 12:00 · longest gap 11:49 (3 of 3) | longest gap 11:55 · longest gap 12:06 · longest gap 12:03 (3 of 3) | longest gap 11:39 · longest gap 11:58 · longest gap 12:12 (3 of 3) | met |
| the reference earns about two thirds to three quarters of a complete run's 228 stars (over the whole run) | 157 by 264:50 (69%); 16 perks taken · 159 by 259:17 (70%); 16 perks taken · 161 by 262:34 (71%); 16 perks taken (3 of 3) | 160 by 263:46 (70%); 16 perks taken · 162 by 259:31 (71%); 16 perks taken · 162 by 264:34 (71%); 16 perks taken (3 of 3) | 160 by 261:17 (70%); 16 perks taken · 164 by 260:47 (72%); 16 perks taken · 157 by 263:30 (69%); 16 perks taken (3 of 3) | 157 by 263:27 (69%); 16 perks taken · 157 by 258:55 (69%); 16 perks taken · 159 by 262:18 (70%); 16 perks taken (3 of 3) | 162 by 261:14 (71%); 16 perks taken · 161 by 261:44 (71%); 16 perks taken · 160 by 259:39 (70%); 16 perks taken (3 of 3) | met |

What is gated, where the brief leaves it open:

- Payback (D93, D107, D108): every level whose worth is income (rate and value levels, and the unlocks of tools and crew) bought with a payback in view, as the catalog card shows one (D198). Levels bought on the random fifth with no payback in view, which the card does not estimate either, are counted and shown (D136). The tweezers' own among them (speed, multi-pluck, the hand premium) are judged by what they pay a player who plucks: the model players pluck for orders alone once they have a brush (D538).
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
| 0:30-1:00 | 12:27 (21) | 14:01 (21) | 11:43 (22) | 15:09 (22) | 12:53 (20) | 13:41 (106) |
| 1:00-1:30 | 16:58 (10) | 20:38 (10) | 18:55 (11) | 19:19 (10) | 22:13 (11) | 19:42 (52) |
| 1:30-2:00 | 16:40 (14) | 20:03 (16) | 18:13 (15) | 19:19 (15) | 18:59 (15) | 18:59 (75) |
| 2:00-2:30 | 37:23 (8) | 31:32 (7) | 32:19 (8) | 33:43 (7) | 38:45 (7) | 34:41 (37) |
| 2:30-3:00 | 39:30 (13) | 41:04 (15) | 43:36 (14) | 37:21 (14) | 38:47 (15) | 39:43 (71) |
| 3:00-3:30 | 38:50 (9) | 38:39 (7) | 43:39 (9) | **25:06 (8)** | 38:44 (8) | 38:39 (41) |
| 3:30-4:00 | 40:30 (16) | 43:44 (13) | 39:14 (16) | 42:21 (15) | 41:14 (16) | 41:14 (76) |

Draw 1:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 7:34 (24) | 8:12 (25) | 7:11 (25) | 6:57 (24) | 6:38 (24) | 7:12 (122) |
| 0:30-1:00 | 13:19 (22) | 13:45 (21) | 13:23 (21) | 13:02 (22) | 13:19 (21) | 13:21 (107) |
| 1:00-1:30 | 21:08 (10) | 22:51 (10) | 20:31 (10) | 21:05 (10) | 20:24 (11) | 21:03 (51) |
| 1:30-2:00 | 20:39 (15) | 18:53 (15) | 19:10 (15) | 17:17 (15) | 17:24 (13) | 19:01 (73) |
| 2:00-2:30 | 34:03 (7) | 35:07 (7) | 28:48 (8) | 27:16 (9) | 26:50 (10) | 29:00 (41) |
| 2:30-3:00 | 34:27 (16) | 37:26 (16) | 36:58 (15) | 33:50 (14) | 28:11 (14) | 35:05 (75) |
| 3:00-3:30 | 41:53 (11) | 42:34 (8) | **50:29 (9)** | **49:56 (9)** | 37:46 (8) | 41:56 (45) |
| 3:30-4:00 | 40:49 (17) | 36:02 (16) | 42:11 (15) | **37:39 (17)** | 32:43 (15) | 38:27 (80) |

Draw 2:

| Half hour | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:30 | 6:44 (23) | 7:30 (25) | 7:03 (24) | 8:01 (25) | 6:43 (26) | 7:12 (123) |
| 0:30-1:00 | 13:58 (23) | 16:29 (21) | 13:19 (22) | 13:21 (21) | 12:58 (20) | 13:38 (107) |
| 1:00-1:30 | 19:21 (10) | 21:15 (11) | 20:45 (10) | 20:38 (10) | 20:48 (10) | 20:54 (51) |
| 1:30-2:00 | 18:20 (15) | 20:10 (14) | 18:12 (15) | 20:49 (15) | 21:59 (15) | 20:40 (74) |
| 2:00-2:30 | 32:16 (8) | 36:03 (8) | 27:49 (6) | 32:08 (10) | 27:36 (9) | 31:27 (41) |
| 2:30-3:00 | **45:34 (14)** | 41:37 (14) | 29:27 (16) | 34:32 (13) | 35:33 (13) | 37:12 (70) |
| 3:00-3:30 | **35:26 (9)** | 41:24 (8) | 36:33 (8) | **45:37 (9)** | 37:28 (9) | 37:28 (43) |
| 3:30-4:00 | 40:45 (15) | 40:43 (16) | 41:55 (14) | 39:39 (14) | 35:11 (17) | 39:48 (76) |

## Removal rate by ten-minute window, every seed and the seeds pooled

The brief's "averaged over ten-minute windows, the removal rate keeps rising until Last Call begins", read on the reference's runs, in sprinkles removed a second. The matrix gates it on the 5 seeds pooled (D228): in each ten-minute window of the shift clock that ends before Last Call in every seed's run (before the earliest of their Last Calls), the runs' removal together, shown as a run's average; no window below the one before it. It is pooled at each of the draws 0, 1, 2 and met when two or three of the draws' pools meet it (D237). Each seed's own windows, to its own Last Call, are shown and not gated: one run's rate grows about a sixth a window with a spread of about as much, so about one window in nine falls by chance (D227). Bold is below the window before it in its column. Pooled, draw by draw: draw 0 met, draw 1 met, draw 2 met: **met**.

Draw 0:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 22 | 22 | 24 | 22 | 22 |
| 0:20-0:30 | 52 | 53 | 49 | 51 | 48 | 51 |
| 0:30-0:40 | 72 | 70 | 66 | 70 | 69 | 69 |
| 0:40-0:50 | 131 | 144 | 114 | 135 | 121 | 129 |
| 0:50-1:00 | 190 | 226 | 184 | 228 | 201 | 206 |
| 1:00-1:10 | 242 | 252 | 271 | 251 | 289 | 261 |
| 1:10-1:20 | 337 | 389 | 452 | 435 | 475 | 418 |
| 1:20-1:30 | 507 | 539 | 554 | 560 | 605 | 553 |
| 1:30-1:40 | 528 | 604 | 591 | 577 | 621 | 584 |
| 1:40-1:50 | 686 | 797 | 777 | 778 | 797 | 767 |
| 1:50-2:00 | 941 | 1132 | 1094 | 1082 | 959 | 1042 |
| 2:00-2:10 | 1196 | 1175 | 1180 | 1117 | 1196 | 1173 |
| 2:10-2:20 | 1251 | 1461 | 1457 | 1259 | 1314 | 1348 |
| 2:20-2:30 | 1753 | 1478 | 1591 | 1650 | 1644 | 1623 |
| 2:30-2:40 | **1606** | 1673 | **1503** | **1608** | 1805 | 1639 |
| 2:40-2:50 | 2081 | 2056 | 2251 | 2123 | 2016 | 2106 |
| 2:50-3:00 | 2239 | 2432 | 2611 | 2184 | 2579 | 2409 |
| 3:00-3:10 | 2812 | 2837 | 3013 | 2956 | 3129 | 2949 |
| 3:10-3:20 | 3381 | 3502 | 3661 | 3174 | **3115** | 3367 |
| 3:20-3:30 | 3610 | 3751 | **3623** | 3957 | 3689 | 3726 |
| 3:30-3:40 | **3501** | 3877 | 4015 | **3611** | 4104 | 3822 |
| 3:40-3:50 | 4866 | 4444 | 4877 | 5429 | 5133 | 4950 |
| 3:50-4:00 | 5393 | 5278 | 5857 | **5341** | 5609 | 5495 |
| 4:00-4:10 | 5511 | 5744 | 5901 | 5950 | 5952 | 5812 |
| 4:10-4:20 | 7435 | 6858 | 6379 | 7070 | 6578 | 6864 |

Draw 1:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 23 | 20 | 25 | 22 | 22 |
| 0:20-0:30 | 52 | 52 | 47 | 49 | 47 | 49 |
| 0:30-0:40 | 70 | 75 | 70 | 72 | 67 | 71 |
| 0:40-0:50 | 142 | 130 | 115 | 137 | 106 | 126 |
| 0:50-1:00 | 211 | 215 | 181 | 223 | 192 | 204 |
| 1:00-1:10 | 317 | 309 | 314 | 311 | 285 | 307 |
| 1:10-1:20 | 448 | 483 | 471 | 488 | 382 | 454 |
| 1:20-1:30 | 546 | 568 | 577 | 573 | 543 | 562 |
| 1:30-1:40 | 616 | 585 | 596 | 619 | 565 | 596 |
| 1:40-1:50 | 767 | 849 | 689 | 856 | 700 | 772 |
| 1:50-2:00 | 1069 | 1129 | 1079 | 1174 | 1000 | 1090 |
| 2:00-2:10 | 1332 | 1167 | 1104 | 1232 | 1198 | 1207 |
| 2:10-2:20 | 1499 | 1277 | 1435 | 1567 | 1410 | 1438 |
| 2:20-2:30 | 1555 | 1597 | 1680 | 1622 | 1746 | 1640 |
| 2:30-2:40 | 1930 | 1884 | 1794 | 1950 | **1683** | 1848 |
| 2:40-2:50 | 2158 | 2239 | 2305 | 2179 | 2330 | 2242 |
| 2:50-3:00 | 2717 | 2731 | 2615 | 2727 | 2657 | 2689 |
| 3:00-3:10 | 2890 | 2964 | 3037 | 2950 | 2943 | 2957 |
| 3:10-3:20 | 3509 | 3714 | 3742 | 3505 | 3304 | 3555 |
| 3:20-3:30 | 3940 | 4029 | 4057 | 3648 | 3587 | 3852 |
| 3:30-3:40 | 4430 | 4436 | 4138 | 4802 | 4097 | 4381 |
| 3:40-3:50 | **4360** | 4464 | 4550 | 5056 | 4765 | 4639 |
| 3:50-4:00 | 6143 | 5448 | 6009 | 5737 | 5576 | 5783 |
| 4:00-4:10 | **6060** | 6794 | **5251** | 6195 | 6027 | 6065 |
| 4:10-4:20 | - | - | - | - | 6687 | - |

Draw 2:

| Window | house | 11 | 22 | 33 | 44 | The 5 pooled (gated) |
|---|---|---|---|---|---|---|
| 0:00-0:10 | 5 | 5 | 5 | 5 | 5 | 5 |
| 0:10-0:20 | 21 | 22 | 22 | 20 | 22 | 21 |
| 0:20-0:30 | 50 | 52 | 47 | 54 | 48 | 50 |
| 0:30-0:40 | 69 | 73 | 69 | 69 | 68 | 70 |
| 0:40-0:50 | 135 | 117 | 125 | 129 | 125 | 126 |
| 0:50-1:00 | 210 | 184 | 198 | 202 | 207 | 200 |
| 1:00-1:10 | 270 | 306 | 306 | 283 | 306 | 294 |
| 1:10-1:20 | 452 | 480 | 460 | 450 | 483 | 465 |
| 1:20-1:30 | 542 | 557 | 564 | 475 | 570 | 542 |
| 1:30-1:40 | **528** | **536** | 581 | 538 | 593 | 555 |
| 1:40-1:50 | 685 | 888 | 794 | 668 | 782 | 764 |
| 1:50-2:00 | 997 | 980 | 1065 | 830 | 956 | 966 |
| 2:00-2:10 | 1224 | 1322 | 1156 | 1359 | 1272 | 1266 |
| 2:10-2:20 | 1233 | 1342 | 1473 | 1412 | 1489 | 1390 |
| 2:20-2:30 | 1590 | 1546 | 1676 | 1901 | 1725 | 1688 |
| 2:30-2:40 | 1665 | 1761 | 1830 | **1777** | 1782 | 1763 |
| 2:40-2:50 | 2383 | 2069 | 2347 | 2274 | 2293 | 2273 |
| 2:50-3:00 | 2465 | 2276 | 2691 | 2575 | 2864 | 2574 |
| 3:00-3:10 | 2971 | 3143 | 2967 | 2823 | 3065 | 2994 |
| 3:10-3:20 | 2983 | 3384 | 3222 | 3684 | 3429 | 3340 |
| 3:20-3:30 | 4142 | 3429 | 3620 | 4051 | 4175 | 3884 |
| 3:30-3:40 | **3792** | 3997 | 4173 | **3968** | 4217 | 4029 |
| 3:40-3:50 | 4747 | 4941 | **4116** | 5270 | 4739 | 4763 |
| 3:50-4:00 | 5294 | 5642 | 5511 | 5462 | 6169 | 5615 |
| 4:00-4:10 | 5676 | **5631** | **5442** | 5759 | 6582 | 5818 |
| 4:10-4:20 | 7370 | 6409 | 6549 | 5836 | - | - |

## All three model players

| Model | Seed | Draw | Brush | First tile | Zone 2 | First crew | Scraper | Buys by 10 / 30 min | Share 0:30 | Share 1:00 | Share 3:00 | Last Call | Finish | Player share (worst 30 min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| steady | house | 0 | 3:03 | 2:33 | 19:16 | 21:31 | 38:38 | 21 / 50 | 0.149% | 0.899% | 26.4% | 4:23:23 | 4:24:50 | 56.5% |
| steady | house | 1 | 3:17 | 2:41 | 19:19 | 21:38 | 37:34 | 21 / 50 | 0.148% | 0.956% | 29.5% | 4:18:01 | 4:19:17 | 57.5% |
| steady | house | 2 | 2:58 | 2:30 | 18:58 | 21:50 | 38:34 | 20 / 49 | 0.145% | 0.934% | 27.7% | 4:21:29 | 4:22:34 | 55.6% |
| steady | 11 | 0 | 3:03 | 2:33 | 18:54 | 20:59 | 37:57 | 21 / 51 | 0.152% | 0.993% | 27.7% | 4:22:04 | 4:23:46 | 57.1% |
| steady | 11 | 1 | 2:58 | 2:30 | 18:45 | 20:23 | 37:13 | 21 / 50 | 0.154% | 0.954% | 29.3% | 4:18:24 | 4:19:31 | 57.6% |
| steady | 11 | 2 | 3:03 | 2:33 | 18:59 | 20:50 | 38:44 | 20 / 50 | 0.150% | 0.862% | 27.7% | 4:23:30 | 4:24:34 | 55.4% |
| steady | 22 | 0 | 3:03 | 2:33 | 18:55 | 21:26 | 39:39 | 20 / 49 | 0.144% | 0.839% | 28.2% | 4:20:00 | 4:21:17 | 57.2% |
| steady | 22 | 1 | 2:56 | 2:35 | 18:40 | 21:45 | 39:21 | 20 / 50 | 0.137% | 0.836% | 28.8% | 4:19:30 | 4:20:47 | 57.1% |
| steady | 22 | 2 | 3:03 | 2:33 | 19:17 | 21:25 | 39:00 | 20 / 50 | 0.142% | 0.892% | 29.4% | 4:22:06 | 4:23:30 | 60.3% |
| steady | 33 | 0 | 3:17 | 2:42 | 19:13 | 20:23 | 38:23 | 20 / 50 | 0.153% | 0.980% | 27.0% | 4:22:09 | 4:23:27 | 59.7% |
| steady | 33 | 1 | 3:03 | 2:34 | 18:25 | 20:26 | 37:24 | 21 / 50 | 0.151% | 0.976% | 30.2% | 4:17:48 | 4:18:55 | 58.3% |
| steady | 33 | 2 | 2:55 | 2:35 | 19:32 | 20:48 | 38:01 | 20 / 50 | 0.149% | 0.913% | 28.7% | 4:21:18 | 4:22:18 | 58.5% |
| steady | 44 | 0 | 3:03 | 2:33 | 18:59 | 20:58 | 37:07 | 20 / 50 | 0.143% | 0.889% | 28.2% | 4:20:07 | 4:21:14 | 58.3% |
| steady | 44 | 1 | 3:03 | 2:33 | 18:37 | 20:19 | 40:20 | 20 / 50 | 0.142% | 0.839% | 28.5% | 4:20:22 | 4:21:44 | 58.3% |
| steady | 44 | 2 | 3:03 | 2:33 | 18:43 | 20:28 | 38:37 | 20 / 51 | 0.143% | 0.908% | 29.8% | 4:18:15 | 4:19:39 | 58.8% |
| expert | house | one run | 1:58 | 1:41 | 10:58 | 14:52 | 33:23 | 27 / 58 | 0.301% | 2.325% | 62.0% | 3:26:40 | 3:28:10 | 59.6% |
| expert | 11 | one run | 1:58 | 1:41 | 10:48 | 15:26 | 33:23 | 26 / 56 | 0.282% | 2.184% | 59.8% | 3:28:36 | 3:29:51 | 58.4% |
| expert | 22 | one run | 1:58 | 1:42 | 11:00 | 15:34 | 32:59 | 27 / 57 | 0.296% | 2.375% | 63.8% | 3:25:05 | 3:26:28 | 59.4% |
| expert | 33 | one run | 1:58 | 1:42 | 11:06 | 15:27 | 27:25 | 27 / 62 | 0.307% | 2.615% | 71.6% | 3:19:12 | 3:20:29 | 64.4% |
| expert | 44 | one run | 1:58 | 1:42 | 10:58 | 15:45 | 34:06 | 26 / 57 | 0.273% | 2.290% | 64.6% | 3:24:30 | 3:25:40 | 60.9% |
| casual | house | one run | 11:43 | 4:39 | 40:12 | 42:53 | 58:36 | 12 / 34 | 0.032% | 0.246% | 7.4% | 6:13:19 | 6:16:33 | 43.5% |
| casual | 11 | one run | 11:40 | 4:39 | 38:52 | 41:35 | 57:36 | 12 / 34 | 0.032% | 0.255% | 7.2% | 6:12:20 | 6:15:24 | 44.4% |
| casual | 22 | one run | 11:41 | 4:39 | 39:57 | 42:58 | 58:44 | 12 / 34 | 0.032% | 0.243% | 7.0% | 6:08:25 | 6:11:18 | 36.8% |
| casual | 33 | one run | 11:43 | 4:40 | 39:25 | 42:00 | 57:54 | 12 / 36 | 0.037% | 0.258% | 7.4% | 6:12:35 | 6:15:00 | 39.8% |
| casual | 44 | one run | 11:43 | 4:39 | 40:33 | 43:14 | 59:11 | 12 / 34 | 0.031% | 0.236% | 6.9% | 6:13:00 | 6:15:49 | 40.8% |

## Policy matrix

Every player against the reference player on the same seed and draw (a player that flips no coin has one run, set against each of the reference's three): the median of the seeds' runs, with the lowest and highest. The finish is the bell; a run cut off at its cap shows how far it went. *Pace* is the time a player takes to reach the share the reference had at 1:00 (or 2:00), over that time. The band is judged seed by seed, two of three (D237: the next table).

| Player | Finish | Against the reference's finish | Share at 2:00 | Against the reference at 2:00 | Pace at the reference's 1:00 share | Pace at its 2:00 share | Band | Result |
|---|---|---|---|---|---|---|---|---|
| Fast expert | 3:26:28 (3:20:29 to 3:29:51) | 0.79x (0.76x to 0.81x) | 17.88% (16.44% to 18.50%) | 2.25x (1.95x to 2.58x) | 0.75x (0.72x to 0.78x) | 0.74x (0.70x to 0.77x) | finishes in no less than 3:15 and no less than 75% of the reference time | met |
| Casual | 6:15:24 (6:11:18 to 6:16:33) | 1.43x (1.41x to 1.45x) | 2.15% (2.02% to 2.20%) | 0.26x (0.25x to 0.31x) | 1.55x (1.50x to 1.57x) | 1.55x (1.48x to 1.57x) | finishes within 6:30 | met |
| Best payback | 4:25:57 (4:22:41 to 4:26:38) | 1.01x (0.99x to 1.03x) | 7.16% (7.07% to 7.63%) | 0.90x (0.82x to 1.08x) | 1.00x (0.98x to 1.02x) | 1.03x (0.98x to 1.05x) | finishes within twice the reference time | met |
| Cheapest first | 4:35:41 (4:30:02 to 4:35:49) | 1.05x (1.02x to 1.06x) | 5.50% (5.43% to 5.91%) | 0.69x (0.66x to 0.83x) | 1.08x (1.04x to 1.09x) | 1.12x (1.06x to 1.14x) | finishes within twice the reference time | met |
| Random purchases | 4:38:39 (4:35:36 to 4:46:08) | 1.06x (1.05x to 1.09x) | 5.46% (5.07% to 5.87%) | 0.69x (0.63x to 0.79x) | 1.07x (1.04x to 1.14x) | 1.13x (1.07x to 1.17x) | finishes within twice the reference time | met |
| Saver (hoards for the next tool) | 4:25:53 (4:19:19 to 4:28:39) | 1.01x (0.99x to 1.03x) | 7.29% (6.62% to 7.88%) | 0.94x (0.76x to 1.07x) | 1.04x (1.00x to 1.09x) | 1.02x (0.98x to 1.08x) | finishes within twice the reference time | met |
| Far-zone rusher | 4:23:03 (4:13:45 to 4:29:22) | 1.01x (0.97x to 1.02x) | 8.03% (6.94% to 8.42%) | 0.99x (0.93x to 1.13x) | 0.96x (0.94x to 1.00x) | 1.00x (0.96x to 1.02x) | finishes within twice the reference time | met |
| No crew | 7:37:49 (6:59:51 to 8:34:23) | 1.75x (1.59x to 1.94x) | 4.83% (4.47% to 5.92%) | 0.63x (0.55x to 0.70x) | 1.07x (1.04x to 1.15x) | 1.16x (1.12x to 1.25x) | finishes within twice the reference time | met |
| Crew manager (no hand tools after 1:00) | -; 15 cut off at 10:00:00 | - | 2.54% (2.43% to 2.73%) | 0.32x (0.28x to 0.38x) | 1.03x (0.98x to 1.14x) | 1.74x (1.58x to 1.83x) | takes at least twice as long as the reference | met |
| Completionist (every ticket and find) | 4:18:03 (4:12:48 to 4:21:17) | 0.99x (0.97x to 0.99x) | 8.55% (7.90% to 8.82%) | 1.08x (1.00x to 1.18x) | 0.99x (0.96x to 1.01x) | 0.98x (0.95x to 1.00x) | finishes within twice the reference time | met |

Each finishing band seed by seed: the player's finish against the reference's of the same draw, draws 0, 1 and 2 in order (the expert's bell and its ratio, the casual player's bell, the others' ratio); a run that missed is in bold, and the band is met on a seed when two or three of its runs meet it (D237).

| Player | Band | house | 11 | 22 | 33 | 44 | Result |
|---|---|---|---|---|---|---|---|
| Fast expert | finishes in no less than 3:15 and no less than 75% of the reference time | 3:28:10, 0.79x · 3:28:10, 0.80x · 3:28:10, 0.79x (3 of 3) | 3:29:51, 0.80x · 3:29:51, 0.81x · 3:29:51, 0.79x (3 of 3) | 3:26:28, 0.79x · 3:26:28, 0.79x · 3:26:28, 0.78x (3 of 3) | 3:20:29, 0.76x · 3:20:29, 0.77x · 3:20:29, 0.76x (3 of 3) | 3:25:40, 0.79x · 3:25:40, 0.79x · 3:25:40, 0.79x (3 of 3) | met |
| Casual | finishes within 6:30 | 6:16:33 · 6:16:33 · 6:16:33 (3 of 3) | 6:15:24 · 6:15:24 · 6:15:24 (3 of 3) | 6:11:18 · 6:11:18 · 6:11:18 (3 of 3) | 6:15:00 · 6:15:00 · 6:15:00 (3 of 3) | 6:15:49 · 6:15:49 · 6:15:49 (3 of 3) | met |
| Best payback | finishes within twice the reference time | 1.00x · 1.03x · 1.01x (3 of 3) | 1.00x · 1.01x · 0.99x (3 of 3) | 1.01x · 1.02x · 1.01x (3 of 3) | 1.01x · 1.03x · 1.02x (3 of 3) | 1.02x · 1.02x · 1.02x (3 of 3) | met |
| Cheapest first | finishes within twice the reference time | 1.03x · 1.05x · 1.04x (3 of 3) | 1.05x · 1.06x · 1.04x (3 of 3) | 1.06x · 1.06x · 1.05x (3 of 3) | 1.02x · 1.04x · 1.03x (3 of 3) | 1.06x · 1.05x · 1.06x (3 of 3) | met |
| Random purchases | finishes within twice the reference time | 1.05x · 1.07x · 1.07x (3 of 3) | 1.06x · 1.07x · 1.06x (3 of 3) | 1.07x · 1.07x · 1.06x (3 of 3) | 1.06x · 1.06x · 1.05x (3 of 3) | 1.07x · 1.09x · 1.06x (3 of 3) | met |
| Saver (hoards for the next tool) | finishes within twice the reference time | 1.01x · 1.01x · 0.99x (3 of 3) | 1.01x · 1.03x · 1.00x (3 of 3) | 1.02x · 1.01x · 0.99x (3 of 3) | 1.00x · 1.03x · 1.02x (3 of 3) | 1.02x · 1.01x · 1.03x (3 of 3) | met |
| Far-zone rusher | finishes within twice the reference time | 1.02x · 1.01x · 1.02x (3 of 3) | 1.02x · 0.98x · 0.97x (3 of 3) | 0.99x · 1.01x · 1.00x (3 of 3) | 1.00x · 1.01x · 0.98x (3 of 3) | 1.01x · 1.01x · 0.98x (3 of 3) | met |
| No crew | finishes within twice the reference time | 1.65x · 1.66x · 1.64x (3 of 3) | 1.59x · 1.84x · 1.94x (3 of 3) | 1.75x · 1.90x · 1.64x (3 of 3) | 1.66x · 1.87x · 1.81x (3 of 3) | 1.84x · 1.77x · 1.71x (3 of 3) | met |
| Crew manager (no hand tools after 1:00) | takes at least twice as long as the reference | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | not by 10:00:00 · not by 10:00:00 · not by 10:00:00 (3 of 3) | met |
| Completionist (every ticket and find) | finishes within twice the reference time | 0.98x · 0.99x · 0.99x (3 of 3) | 0.99x · 0.97x · 0.98x (3 of 3) | 0.99x · 0.98x · 0.98x (3 of 3) | 0.99x · 0.99x · 0.99x (3 of 3) | 0.98x · 0.99x · 0.99x (3 of 3) | met |

Every catalog level is bought by the best-payback policy before 95% of the donut: **met on every seed**.

No gap between purchases longer than 4 minutes until the catalog is bought out, for the best-payback policy (the brief: "for a policy that buys the best affordable item"; the reference's own longest gap is in its table above, D186): **met on every seed** (house 3:52, 11 3:44, 22 3:25, 33 3:57, 44 3:48).

## Milestone spacing, every player

Until the countdown: the longest gap between milestones (the brief: at most 15 minutes) and, after the slash, the shortest where a threshold was chosen for the curve (at least 5; the brief's own 1-2-5 rungs and tenths may come faster). Gated for the reference (its table above, two of three: D237), shown for the other players; a player that flips a coin shows its draws 0, 1 and 2 in order; bold is out of the band (D199).

| Player | house | 11 | 22 | 33 | 44 |
|---|---|---|---|---|---|
| Steady active (the reference) (gated) | 12:43 / 5:55 · 11:40 / 6:09 · 11:51 / 6:20 | 13:04 / 5:49 · 12:03 / 6:08 · 12:29 / 6:53 | 13:05 / 6:12 · 12:43 / 5:36 · 11:49 / 6:43 | 12:50 / 6:34 · 12:06 / 6:32 · 12:03 / 6:11 | 12:04 / 6:29 · 12:47 / 6:30 · 12:14 / 6:26 |
| Fast expert | 11:48 / **4:36** | 12:09 / **4:32** | 11:17 / **4:56** | 12:07 / **4:17** | 11:04 / **4:04** |
| Casual | **18:49** / 8:11 | **17:43** / 8:44 | **19:14** / 8:16 | **18:08** / 8:32 | **18:33** / 8:11 |
| Best payback | 12:55 / 6:38 | 12:00 / 5:52 | 13:41 / 5:42 | **17:49** / 6:14 | 13:49 / 5:57 |
| Cheapest first | 14:11 / 6:24 | 13:17 / 6:10 | 14:28 / 6:24 | 13:56 / 6:13 | 14:45 / 6:14 |
| Random purchases | 13:41 / 6:38 · 13:39 / 6:38 · 14:22 / 6:43 | 13:29 / 6:00 · 14:07 / 6:12 · 14:43 / 6:14 | 14:21 / 6:17 · 14:01 / 6:12 · 13:20 / 6:35 | 13:05 / 5:53 · 14:07 / 6:05 · 13:44 / 6:23 | 13:13 / 6:13 · 14:11 / 6:32 · 13:45 / 5:48 |
| Saver (hoards for the next tool) | 12:47 / 6:18 · 11:38 / 6:23 · 12:00 / 6:14 | 12:20 / 6:28 · 12:33 / 6:00 · 12:03 / 6:02 | 12:26 / 6:24 · 11:48 / 6:13 · 11:50 / 5:47 | 12:13 / 6:03 · 11:54 / 6:33 · 12:07 / 6:05 | 12:28 / 6:16 · 12:22 / 6:20 · 13:20 / 5:59 |
| Far-zone rusher | 12:49 / 6:03 · 11:44 / 6:11 · 12:41 / 5:23 | 14:31 / 6:14 · 11:34 / 6:01 · 12:05 / 6:18 | 12:06 / 5:05 · 12:34 / 6:02 · 12:19 / 5:44 | 12:27 / 6:01 · 11:34 / 5:36 · 11:41 / 5:01 | 12:31 / 5:08 · 12:12 / 5:53 · 11:30 / 5:22 |
| No crew | **31:43** / 7:16 · **30:44** / 7:27 · **31:58** / 7:00 | **31:15** / 7:07 · **43:21** / 7:45 · **50:06** / 7:34 | **47:17** / 7:52 · **49:48** / 6:47 · **36:36** / 7:01 | **31:24** / 7:03 · **40:13** / 7:24 · **36:56** / 8:01 | **42:53** / 6:58 · **40:06** / 7:18 · **40:27** / 7:28 |
| Crew manager (no hand tools after 1:00) | **66:59** / 7:31 · **69:18** / 8:32 · **69:18** / 11:33 | **63:53** / 10:38 · **61:59** / 11:09 · **67:53** / 9:48 | **68:07** / 9:02 · **67:30** / 10:55 · **58:40** / 10:29 | **67:13** / 11:39 · **63:19** / 12:43 · **67:10** / 6:59 | **71:11** / 11:44 · **69:57** / 12:14 · **71:24** / 11:04 |
| Completionist (every ticket and find) | 12:19 / 6:31 · 12:11 / 6:14 · 12:52 / 5:56 | 12:01 / 5:55 · 11:52 / 5:54 · 12:35 / 6:35 | 12:44 / 6:18 · 12:07 / 6:02 · 11:53 / 6:26 | 12:35 / 6:36 · 12:36 / 5:44 · 13:35 / 6:19 | 11:30 / 6:12 · 11:44 / 6:09 · 12:30 / 6:10 |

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
| thirdHand | 14 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| ticketRadar | 5 | Casual, Cheapest first, Random purchases, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| swapAnytime | 4 | Steady active (the reference), Fast expert, Casual, Best payback, Cheapest first, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| chainSweep | 13 | Steady active (the reference), Fast expert, Casual, Best payback, Random purchases, Saver (hoards for the next tool), Far-zone rusher, No crew, Completionist (every ticket and find) | 0, 1, 2 |
| handChains | 9 | Casual, Best payback, Cheapest first, Random purchases, Far-zone rusher, No crew, Completionist (every ticket and find), Saver (hoards for the next tool) | 0, 1, 2 |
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
| 11 | 263:46, 259:31, 264:34, 265:10 | 240:10, 245:36, 241:02, 240:09 | 263:15 | 241:44 | -8.2% | 13:55 | 1.45x · 1.58x · 1.65x (3 of 3) |
| 22 | 261:17, 260:47, 263:30, 261:35 | 241:07, 247:48, 245:44, 241:37 | 261:47 | 244:04 | -6.8% | 12:59 | 1.78x · 1.80x · 1.74x (3 of 3) |
| 33 | 263:27, 258:55, 262:18, 256:46 | 241:20, 238:36, 239:24, 243:07 | 260:21 | 240:37 | -7.6% | 13:39 | 1.64x · 1.79x · 1.64x (3 of 3) |
| 44 | 261:14, 261:44, 259:39, 262:25 | 245:43, 242:28, 240:47, 245:07 | 261:16 | 243:31 | -6.8% | 13:56 | 1.64x · 1.72x · 1.50x (3 of 3) |

## Plaques

Every plaque is earned by at least one run of the matrix by the bell, except the 2 that ask for one deliberate act no model player is written to do, which this band leaves out (D178): theHair, which 37 of the 125 runs come by all the same; refund, which no run earns. Read on the matrix at each draw, met when two or three of the draws meet it (D237): draw 0 met, draw 1 met, draw 2 met. **Met.** The reference earns 30 · 30 · 31 of 33 on the house seed (draws 0, 1, 2).

| Plaque | Runs that earn it | Players | Earliest | Earned at draws | Reference, house seed (draw 0) |
|---|---|---|---|---|---|
| firstPluck | 125 of 125 | 11 of 11 | 0:01 | 0, 1, 2 | 0:01 |
| firstPour | 125 of 125 | 11 of 11 | 0:09 | 0, 1, 2 | 0:11 |
| firstPurchase | 125 of 125 | 11 of 11 | 0:10 | 0, 1, 2 | 0:12 |
| firstTile | 125 of 125 | 11 of 11 | 1:41 | 0, 1, 2 | 2:33 |
| brush | 125 of 125 | 11 of 11 | 1:58 | 0, 1, 2 | 3:03 |
| scraper | 125 of 125 | 11 of 11 | 27:25 | 0, 1, 2 | 38:38 |
| vac | 110 of 125 | 10 of 11 | 49:59 | 0, 1, 2 | 76:31 |
| ride | 110 of 125 | 10 of 11 | 101:42 | 0, 1, 2 | 142:24 |
| fan | 110 of 125 | 10 of 11 | 176:40 | 0, 1, 2 | 235:10 |
| fork | 125 of 125 | 11 of 11 | 39:13 | 0, 1, 2 | 47:17 |
| firstInlet | 125 of 125 | 11 of 11 | 12:06 | 0, 1, 2 | 18:55 |
| ants | 110 of 125 | 10 of 11 | 14:41 | 0, 1, 2 | 21:06 |
| bots | 110 of 125 | 10 of 11 | 53:53 | 0, 1, 2 | 78:30 |
| posts | 110 of 125 | 10 of 11 | 76:49 | 0, 1, 2 | 107:00 |
| flies | 110 of 125 | 10 of 11 | 146:07 | 0, 1, 2 | 193:16 |
| firstZone | 125 of 125 | 11 of 11 | 19:49 | 0, 1, 2 | 27:58 |
| halfZones | 125 of 125 | 11 of 11 | 84:16 | 0, 1, 2 | 112:32 |
| allZones | 110 of 125 | 10 of 11 | 200:25 | 0, 1, 2 | 264:47 |
| firstFind | 125 of 125 | 11 of 11 | 13:01 | 0, 1, 2 | 19:55 |
| allFinds | 49 of 125 | 9 of 11 | 206:53 | 0, 1, 2 | - |
| theHair | 37 of 125 | 9 of 11 | 182:22 | 0, 1, 2 | - |
| firstOrder | 125 of 125 | 11 of 11 | 3:37 | 0, 1, 2 | 5:32 |
| allOrders | 102 of 125 | 9 of 11 | 245:04 | 0, 1, 2 | 257:20 |
| firstChain | 125 of 125 | 11 of 11 | 24:39 | 0, 1, 2 | 39:11 |
| bigChain | 110 of 125 | 10 of 11 | 65:48 | 0, 1, 2 | 129:46 |
| firstPerk | 125 of 125 | 11 of 11 | 2:41 | 0, 1, 2 | 20:00 |
| refund | 0 of 125 (by choice) | 0 of 11 | - | - | - |
| shoo | 125 of 125 | 11 of 11 | 9:03 | 0, 1, 2 | 14:05 |
| halfway | 110 of 125 | 10 of 11 | 163:26 | 0, 1, 2 | 216:49 |
| catalogOut | 90 of 125 | 8 of 11 | 232:05 | 0, 1, 2 | 250:47 |
| staffParty | 90 of 125 | 8 of 11 | 232:23 | 0, 1, 2 | 250:47 |
| lastCall | 110 of 125 | 10 of 11 | 199:12 | 0, 1, 2 | 263:23 |
| bell | 110 of 125 | 10 of 11 | 200:29 | 0, 1, 2 | 264:50 |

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
| 40 | 0.286% | 40.1 | 35.8 | 273.55 | $3,435 | scraper | 1700 | 3 | 2 | 4 |
| 45 | 0.384% | 59.5 | 43.6 | 489.61 | $5,883 | scraper | 3500 | 3 | 3 | 5 |
| 50 | 0.537% | 100.6 | 52.0 | 643.04 | $9,099 | scraper | 3605 | 3 | 4 | 5 |
| 55 | 0.688% | 84.4 | 73.8 | 982.65 | $14,012 | scraper | 5150 | 3 | 4 | 6 |
| 60 | 0.899% | 140.4 | 74.1 | 1551.91 | $21,771 | scraper | 5150 | 4 | 4 | 6 |
| 65 | 1.096% | 126.3 | 79.5 | 2940.72 | $36,475 | scraper | 7210 | 4 | 4 | 6 |
| 70 | 1.361% | 163.1 | 109.3 | 3923.64 | $56,093 | scraper | 7210 | 4 | 4 | 7 |
| 75 | 1.625% | 159.2 | 110.3 | 3810.60 | $75,146 | scraper | 10300 | 4 | 5 | 7 |
| 80 | 2.005% | 286.3 | 112.2 | 6628.72 | $108,290 | vac | 10300 | 4 | 5 | 7 |
| 85 | 2.469% | 333.4 | 145.6 | 10923.31 | $162,906 | vac | 14420 | 5 | 5 | 7 |
| 90 | 2.973% | 340.9 | 182.7 | 18055.89 | $253,186 | vac | 14420 | 5 | 5 | 8 |
| 95 | 3.431% | 292.0 | 188.0 | 14241.97 | $324,396 | vac | 14420 | 5 | 5 | 8 |
| 100 | 3.981% | 381.9 | 187.3 | 17163.64 | $410,214 | vac | 14420 | 5 | 6 | 8 |
| 105 | 4.639% | 489.6 | 198.6 | 34980.33 | $585,115 | vac | 14420 | 6 | 6 | 8 |
| 110 | 5.291% | 424.9 | 249.8 | 37592.36 | $773,077 | vac | 14420 | 6 | 7 | 8 |
| 115 | 6.109% | 533.2 | 315.0 | 74807.54 | $1,147,115 | vac | 14420 | 7 | 7 | 8 |
| 120 | 7.088% | 676.9 | 348.4 | 78918.13 | $1,541,706 | vac | 14420 | 7 | 7 | 8 |
| 125 | 8.178% | 711.2 | 423.1 | 143012.79 | $2,256,770 | vac | 14420 | 7 | 9 | 8 |
| 130 | 9.372% | 810.2 | 437.6 | 214817.11 | $3,330,855 | vac | 14420 | 7 | 9 | 8 |
| 135 | 10.703% | 894.8 | 494.3 | 172709.84 | $4,194,404 | vac | 14852 | 7 | 9 | 8 |
| 140 | 11.761% | 628.4 | 479.4 | 185988.42 | $5,124,347 | vac | 14852 | 7 | 9 | 8 |
| 145 | 13.298% | 1066.9 | 534.1 | 228312.96 | $6,265,911 | Glazier | 14852 | 7 | 9 | 8 |
| 150 | 15.108% | 1355.6 | 534.8 | 393452.82 | $8,233,175 | Glazier | 14852 | 8 | 9 | 8 |
| 155 | 16.428% | 907.2 | 475.0 | 338393.88 | $9,925,145 | Glazier | 14852 | 8 | 9 | 8 |
| 160 | 18.175% | 1369.5 | 456.0 | 425166.19 | $12,050,976 | Glazier | 14852 | 8 | 9 | 8 |
| 165 | 19.811% | 1161.2 | 547.6 | 589930.22 | $15,000,627 | Glazier | 14852 | 8 | 11 | 8 |
| 170 | 22.150% | 1763.4 | 681.2 | 1315068.40 | $21,575,969 | Glazier | 14852 | 8 | 11 | 8 |
| 175 | 24.421% | 1588.2 | 784.7 | 851986.41 | $25,835,901 | vac | 14852 | 9 | 11 | 8 |
| 180 | 26.427% | 1323.0 | 778.4 | 908647.68 | $30,379,139 | vac | 14852 | 9 | 11 | 8 |
| 185 | 28.811% | 1403.6 | 1088.5 | 2476903.31 | $42,763,656 | Glazier | 14852 | 9 | 12 | 8 |
| 190 | 31.799% | 1792.0 | 1336.2 | 1601260.28 | $50,769,957 | Glazier | 14852 | 9 | 13 | 8 |
| 195 | 34.796% | 1739.0 | 1398.9 | 2768394.91 | $64,611,932 | Glazier | 14852 | 9 | 13 | 8 |
| 200 | 38.257% | 2252.3 | 1367.6 | 3641419.89 | $82,819,031 | Glazier | 14852 | 10 | 14 | 8 |
| 205 | 41.766% | 2363.2 | 1298.8 | 2573349.05 | $95,685,777 | Glazier | 14852 | 10 | 14 | 8 |
| 210 | 45.152% | 2100.3 | 1441.5 | 3269905.39 | $112,035,304 | Glazier | 14852 | 10 | 14 | 8 |
| 215 | 48.871% | 2374.2 | 1513.5 | 3626149.94 | $130,166,053 | Glazier | 14852 | 10 | 14 | 8 |
| 220 | 51.838% | 1538.0 | 1561.1 | 8394947.32 | $172,140,790 | Glazier | 14852 | 10 | 14 | 8 |
| 225 | 56.070% | 2831.7 | 1583.0 | 8446028.43 | $214,370,932 | Glazier | 14852 | 10 | 14 | 8 |
| 230 | 61.131% | 3545.1 | 1748.0 | 11739410.56 | $273,067,985 | Glazier | 14852 | 10 | 16 | 8 |
| 235 | 65.867% | 3120.5 | 1835.4 | 13613672.83 | $341,136,349 | Glazier | 14852 | 10 | 16 | 8 |
| 240 | 71.430% | 4002.3 | 1819.2 | 17005425.18 | $426,163,475 | Glazier | 14852 | 10 | 16 | 8 |
| 245 | 76.811% | 3849.8 | 1780.0 | 31216419.77 | $582,245,574 | Glazier | 14852 | 10 | 16 | 8 |
| 250 | 81.955% | 3647.6 | 1730.8 | 39883631.97 | $781,663,734 | Glazier | 14852 | 10 | 16 | 8 |
| 255 | 88.496% | 4983.5 | 1858.5 | 95568318.05 | $1,259,505,324 | Glazier | 14852 | 10 | 16 | 8 |
| 260 | 96.155% | 5993.4 | 2019.8 | 87516916.32 | $1,697,089,905 | Glazier | 14852 | 10 | 16 | 8 |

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
- 38:38 tool: bench scraper
- 39:11 system: the first popping-candy chain
- 43:52 system: pager
- 47:17 tool: dowsing fork
- 51:50 system: tube travel
- 59:10 zone 4 certified
- 64:44 system: hookup
- 76:31 tool: crumb vac
- 78:30 crew: busbots
- 82:56 zone 5 certified
- 93:09 system: zipline
- 102:14 zone 6 certified
- 107:00 crew: suction posts
- 113:39 zone 7 certified
- 124:06 system: route planner
- 132:22 milestone: 10% of the donut
- 142:24 tool: the Glazier
- 147:59 zone 8 certified
- 153:07 system: the fork's needle
- 165:29 milestone: 20% of the donut
- 170:05 zone 9 certified
- 183:30 system: the fork's readout
- 187:08 milestone: 30% of the donut
- 193:16 crew: trained flies
- 198:45 zone 10 certified
- 202:44 milestone: 40% of the donut
- 210:40 system: the swarm flag
- 216:49 milestone: 50% of the donut
- 229:07 milestone: 60% of the donut
- 235:10 tool: fan remote
- 238:42 milestone: 70% of the donut
- 248:11 milestone: 80% of the donut
- 250:47 system: the catalog bought out opens the Staff Party Fund
- 256:14 milestone: 90% of the donut
- 260:23 milestone: the countdown begins
- 263:23 system: Last Call
- 264:50 the last sprinkle and the bell

Gaps: median 5:10, longest 13:25. A zone counts when its certificate opens it; a zone finished is a closed loop, counted in the loop bands, not something new (D199).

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
| 0:39:00 | system.candy | system | 0:39:11 |
| 0:40:00 | tool.scraper | tool | 0:38:38 |
| 0:45:00 | tool.fork | tool | 0:47:17 |
| 0:50:00 | system.pager | system | 0:43:52 |
| 0:55:00 | system.tubePass | system | 0:51:50 |
| 1:01:00 | zone.4 | zone | 0:59:10 |
| 1:10:00 | system.hookup | system | 1:04:44 |
| 1:15:00 | tool.vac | tool | 1:16:31 |
| 1:20:00 | crew.bots | crew | 1:18:30 |
| 1:26:00 | zone.5 | zone | 1:22:56 |
| 1:34:00 | system.zipline | system | 1:33:09 |
| 1:39:00 | zone.6 | zone | 1:42:14 |
| 1:47:00 | crew.posts | crew | 1:47:00 |
| 1:56:00 | zone.7 | zone | 1:53:39 |
| 2:06:00 | tool.ride | tool | 2:22:24 |
| 2:20:00 | system.planner | system | 2:04:06 |
| 2:20:18 | milestone.10 | milestone | 2:12:22 |
| 2:27:00 | system.needle | system | 2:33:07 |
| 2:32:00 | zone.8 | zone | 2:27:59 |
| 2:46:00 | zone.9 | zone | 2:50:05 |
| 2:50:42 | milestone.20 | milestone | 2:45:29 |
| 2:54:00 | system.readout | system | 3:03:30 |
| 3:00:00 | crew.flies | crew | 3:13:16 |
| 3:09:00 | zone.10 | zone | 3:18:45 |
| 3:11:54 | milestone.30 | milestone | 3:07:08 |
| 3:24:00 | system.flag | system | 3:30:40 |
| 3:29:24 | milestone.40 | milestone | 3:22:44 |
| 3:40:00 | tool.fan | tool | 3:55:10 |
| 3:43:00 | milestone.50 | milestone | 3:36:49 |
| 3:54:12 | milestone.60 | milestone | 3:49:07 |
| 4:04:18 | milestone.70 | milestone | 3:58:42 |
| 4:13:54 | milestone.80 | milestone | 4:08:11 |
| 4:18:18 | system.staffParty | system | 4:10:47 |
| 4:22:24 | milestone.90 | milestone | 4:16:14 |
| 4:27:42 | milestone.countdown | milestone | 4:20:23 |
| 4:29:36 | system.lastCall | system | 4:23:23 |
| 4:30:00 | ending | ending | 4:24:50 |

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
| 35:14 | crew.colonies | rate | 3 | $200 | 10:43 | random |
| 36:20 | paper.tileBonus | value | 3 | $200 | 26:33 | best |
| 37:16 | crew.antRate | rate | 3 | $250 | 10:27 | best |
| 37:43 | carry.tub | friction | 4 | $200 | saves 2.5 s a minute | best |
| 38:38 | scraper.unlock | unlock | 1 | $200 | 7:54 | gate |
| 39:14 | scraper.width | rate | 1 | $200 | 11:45 | best |
| 39:53 | paper.premium | value | 1 | $150 | no gain measured | random |
| 40:19 | scraper.push | rate | 1 | $200 | 10:20 | best |
| 40:47 | legs.permits | convenience | 3 | $200 | 29:02 | best |
| 41:18 | legs.skates | friction | 2 | $200 | saves 0.8 s a minute | best |
| 41:46 | scraper.push | rate | 2 | $250 | 15:51 | best |
| 42:19 | carry.tub | friction | 5 | $250 | saves 3.0 s a minute | best |
| 42:48 | carry.hopper | friction | 1 | $250 | saves 3.1 s a minute | best |
| 43:12 | crew.colonies | rate | 4 | $300 | 10:14 | best |
| 43:12 | scraper.width | rate | 2 | $250 | 15:13 | random |
| 43:52 | legs.pager | convenience | 1 | $300 | 16:08 | best |
| 44:54 | scraper.push | rate | 3 | $300 | 21:49 | best |
| 45:33 | scraper.width | rate | 3 | $300 | 22:09 | best |
| 46:13 | scraper.width | rate | 4 | $360 | 25:36 | best |
| 46:47 | tweezers.speed | rate | 3 | $200 | no gain measured | random |
| 47:17 | fork.unlock | convenience | 1 | $400 | 27:56 | best |
| 47:48 | fork.range | convenience | 1 | $430 | 90:08 | best |
| 49:07 | crew.antRate | rate | 4 | $630 | 11:24 | best |
| 49:37 | legs.permits | convenience | 4 | $520 | 132:19 | random |
| 50:08 | tweezers.snap | convenience | 3 | $520 | no gain measured | random |
| 50:39 | crew.colonies | rate | 5 | $640 | 11:23 | best |
| 51:09 | legs.walk | friction | 4 | $300 | saves 0.5 s a minute | best |
| 51:50 | legs.tubePass | convenience | 1 | $620 | 17:08 | best |
| 52:26 | carry.hopper | friction | 2 | $530 | saves 1.3 s a minute | random |
| 52:56 | paper.raise | value | 5 | $840 | 7:54 | best |
| 53:33 | scraper.push | rate | 4 | $620 | 12:27 | best |
| 54:13 | paper.zoneBonus | value | 2 | $650 | 12:09 | best |
| 55:04 | scraper.width | rate | 5 | $630 | 23:06 | best |
| 55:37 | crew.antRange | convenience | 2 | $860 | 19:27 | random |
| 56:23 | paper.tileBonus | value | 4 | $1,100 | 28:14 | best |
| 57:17 | paper.premium | value | 2 | $520 | no gain measured | random |
| 59:10 | paper.cert | cert | 3 | $3,300 | gate | gate |
| 59:49 | scraper.width | rate | 6 | $1,300 | 17:52 | best |
| 60:32 | tweezers.speed | rate | 4 | $1,200 | no gain measured | random |
| 61:33 | legs.skates | friction | 3 | $1,300 | saves 1.6 s a minute | random |
| 62:51 | carry.hopper | friction | 3 | $2,300 | saves 6.0 s a minute | best |
| 64:03 | crew.antRate | rate | 5 | $2,900 | 15:14 | random |
| 64:44 | carry.hookup | unlock | 1 | $7,000 | saves 5.3 s a minute | gate |
| 65:35 | crew.colonies | rate | 6 | $2,900 | 16:29 | best |
| 66:40 | paper.raise | value | 6 | $3,600 | 5:45 | best |
| 67:26 | paper.tips | value | 1 | $3,900 | 17:27 | best |
| 68:40 | legs.permits | convenience | 5 | $4,700 | 289:44 | best |
| 70:33 | carry.hookupRange | convenience | 1 | $7,200 | 183:00 | best |
| 72:08 | legs.walk | friction | 5 | $6,000 | saves 1.0 s a minute | best |
| 74:03 | carry.hopper | friction | 4 | $7,300 | saves 4.4 s a minute | best |
| 76:31 | vac.unlock | unlock | 1 | $14,000 | 11:36 | gate |
| 78:30 | crew.bots | unlock | 1 | $15,000 | 34:09 | gate |
| 80:17 | crew.antRange | convenience | 3 | $9,900 | 30:26 | best |
| 82:56 | paper.cert | cert | 4 | $19,000 | gate | gate |
| 83:26 | crew.antRate | rate | 6 | $10,000 | 24:14 | best |
| 83:26 | paper.tileBonus | value | 5 | $10,000 | 36:36 | best |
| 84:52 | carry.hopper | friction | 5 | $13,000 | saves 0.1 s a minute | random |
| 85:49 | crew.colonies | rate | 7 | $13,000 | 32:03 | best |
| 86:58 | tweezers.snap | convenience | 4 | $11,000 | no gain measured | random |
| 88:08 | carry.hookupRange | convenience | 2 | $13,000 | 93:09 | best |
| 88:38 | vac.suction | rate | 1 | $15,000 | 10:46 | best |
| 88:38 | vac.range | convenience | 1 | $15,000 | 18:48 | best |
| 89:23 | legs.skates | friction | 4 | $13,000 | saves 0.3 s a minute | best |
| 90:16 | vac.cone | convenience | 1 | $15,000 | 19:47 | best |
| 91:15 | vac.range | convenience | 2 | $20,000 | 38:51 | best |
| 92:08 | paper.premium | value | 3 | $5,000 | no gain measured | random |
| 92:38 | tweezers.multi | rate | 1 | $3,600 | no gain measured | random |
| 93:09 | legs.zipline | convenience | 1 | $16,000 | 62:09 | best |
| 94:39 | vac.cone | convenience | 2 | $20,000 | 74:04 | best |
| 96:14 | legs.permits | convenience | 6 | $20,000 | 145:09 | best |
| 97:51 | crew.antRange | convenience | 4 | $25,000 | 33:58 | best |
| 99:04 | fork.range | convenience | 2 | $25,000 | 163:23 | best |
| 100:27 | vac.suction | rate | 2 | $26,000 | 20:42 | best |
| 102:14 | paper.cert | cert | 5 | $68,000 | gate | gate |
| 103:26 | crew.fleet | rate | 1 | $26,000 | 28:29 | best |
| 104:36 | paper.raise | value | 7 | $30,000 | 10:57 | best |
| 105:06 | vac.suction | rate | 3 | $34,000 | 14:33 | best |
| 107:00 | crew.posts | unlock | 1 | $70,000 | 40:51 | gate |
| 108:15 | paper.tips | value | 2 | $30,000 | 14:45 | best |
| 109:12 | crew.fleet | rate | 2 | $30,000 | 15:12 | best |
| 109:42 | paper.zoneBonus | value | 3 | $30,000 | 21:13 | best |
| 109:42 | vac.range | convenience | 3 | $30,000 | 38:35 | best |
| 110:35 | vac.range | convenience | 4 | $30,000 | 35:44 | best |
| 111:23 | vac.cone | convenience | 3 | $30,000 | 43:19 | best |
| 112:12 | carry.hookupRange | convenience | 3 | $30,000 | 77:29 | best |
| 113:39 | paper.cert | cert | 6 | $205,000 | gate | gate |
| 114:10 | vac.cone | convenience | 4 | $40,000 | 14:22 | random |
| 114:49 | vac.suction | rate | 4 | $40,000 | 5:16 | best |
| 115:37 | vac.suction | rate | 5 | $40,000 | 13:28 | best |
| 116:23 | vac.suction | rate | 6 | $40,000 | 12:31 | best |
| 116:53 | crew.botSpeed | rate | 1 | $40,000 | 19:49 | best |
| 116:53 | tweezers.speed | rate | 5 | $8,000 | no gain measured | random |
| 117:23 | crew.botWidth | rate | 1 | $40,000 | 18:07 | random |
| 117:53 | vac.range | convenience | 5 | $50,000 | 17:13 | best |
| 118:51 | crew.fleet | rate | 3 | $80,000 | 21:23 | best |
| 119:44 | paper.premium | value | 4 | $80,000 | no gain measured | random |
| 120:31 | legs.permits | convenience | 7 | $80,000 | 200:59 | best |
| 121:22 | crew.postCount | rate | 1 | $100,000 | 27:16 | random |
| 121:52 | crew.postRadius | convenience | 1 | $100,000 | 18:10 | best |
| 122:41 | paper.raise | value | 8 | $150,000 | 13:21 | best |
| 123:20 | carry.hookupRange | convenience | 4 | $120,000 | 79:07 | best |
| 124:06 | crew.planner | convenience | 1 | $80,000 | 14:16 | best |
| 125:35 | paper.tips | value | 3 | $200,000 | 38:12 | best |
| 128:03 | paper.seniority | value | 1 | $700,000 | 39:51 | best |
| 128:03 | tweezers.multi | rate | 2 | $15,000 | no gain measured | random |
| 130:32 | crew.botWidth | rate | 2 | $380,000 | 44:57 | best |
| 132:19 | crew.antRange | convenience | 5 | $350,000 | 46:25 | best |
| 136:31 | crew.postRadius | convenience | 2 | $550,000 | 91:49 | best |
| 139:29 | tweezers.multi | rate | 3 | $30,000 | no gain measured | random |
| 139:59 | paper.seniority | value | 2 | $700,000 | 36:33 | best |
| 142:24 | ride.unlock | unlock | 1 | $550,000 | 14:27 | gate |
| 145:15 | ride.speed | rate | 1 | $700,000 | 50:36 | best |
| 147:59 | paper.cert | cert | 7 | $1,300,000 | gate | gate |
| 149:56 | carry.rideHopper | friction | 1 | $600,000 | saves 1.4 s a minute | best |
| 151:32 | paper.raise | value | 9 | $750,000 | 22:15 | best |
| 153:07 | fork.needle | convenience | 1 | $2,500 | 0:30 | best |
| 153:51 | paper.premium | value | 5 | $250,000 | no gain measured | random |
| 155:03 | carry.rideHopper | friction | 2 | $700,000 | saves 5.5 s a minute | best |
| 157:21 | ride.deck | rate | 1 | $750,000 | 46:04 | best |
| 159:19 | ride.deck | rate | 2 | $750,000 | 37:30 | best |
| 160:21 | crew.postCount | rate | 2 | $850,000 | 67:41 | best |
| 162:09 | crew.postPull | rate | 1 | $850,000 | 60:37 | best |
| 163:52 | paper.seniority | value | 3 | $950,000 | 8:02 | best |
| 164:56 | ride.speed | rate | 2 | $900,000 | 42:57 | best |
| 166:32 | crew.postPull | rate | 2 | $1,200,000 | 10:49 | best |
| 167:34 | ride.deck | rate | 3 | $1,200,000 | 29:34 | best |
| 167:34 | tweezers.speed | rate | 6 | $30,000 | no gain measured | random |
| 168:42 | crew.fleet | rate | 4 | $1,200,000 | 39:30 | best |
| 170:05 | paper.cert | cert | 8 | $3,000,000 | gate | gate |
| 171:44 | crew.botWidth | rate | 3 | $1,300,000 | 57:53 | best |
| 173:34 | ride.speed | rate | 3 | $1,400,000 | 35:19 | best |
| 174:53 | crew.postRadius | convenience | 3 | $1,400,000 | 34:43 | best |
| 176:04 | crew.postRadius | convenience | 4 | $1,400,000 | 34:40 | best |
| 177:31 | crew.botSpeed | rate | 2 | $1,500,000 | 47:33 | best |
| 179:11 | carry.rideHopper | friction | 3 | $1,200,000 | saves 1.6 s a minute | random |
| 180:42 | crew.postPull | rate | 3 | $1,600,000 | 77:56 | random |
| 181:24 | crew.botSpeed | rate | 3 | $1,800,000 | 39:07 | best |
| 182:05 | paper.raise | value | 10 | $4,400,000 | 19:57 | best |
| 183:30 | fork.readout | convenience | 1 | $150,000 | 3:14 | random |
| 184:43 | crew.postCount | rate | 3 | $4,800,000 | 47:47 | best |
| 186:45 | carry.rideHopper | friction | 4 | $2,800,000 | saves 1.8 s a minute | best |
| 189:13 | fork.range | convenience | 3 | $4,500,000 | 256:22 | best |
| 191:38 | paper.raise | value | 11 | $5,200,000 | 34:27 | best |
| 193:16 | crew.flies | unlock | 1 | $5,500,000 | 20:45 | gate |
| 195:30 | legs.permits | convenience | 8 | $3,500,000 | 299:16 | best |
| 197:36 | crew.swarm | rate | 1 | $5,500,000 | 52:14 | best |
| 198:45 | paper.cert | cert | 9 | $10,000,000 | gate | gate |
| 200:42 | crew.swarm | rate | 2 | $5,500,000 | 38:50 | best |
| 203:27 | carry.rideHopper | friction | 5 | $6,500,000 | saves 2.0 s a minute | best |
| 205:21 | paper.seniority | value | 4 | $7,000,000 | 19:55 | random |
| 207:37 | carry.hookupRange | convenience | 5 | $6,500,000 | 186:23 | best |
| 210:40 | crew.flag | unlock | 1 | $9,000,000 | 56:57 | gate |
| 212:34 | crew.postPull | rate | 4 | $7,500,000 | 56:57 | random |
| 214:58 | crew.fleet | rate | 5 | $8,500,000 | 30:55 | best |
| 217:49 | crew.swarm | rate | 3 | $8,500,000 | 63:24 | best |
| 219:16 | crew.swarm | rate | 4 | $8,500,000 | 73:21 | best |
| 219:24 | paper.seniority | value | 5 | $22,000,000 | 18:17 | best |
| 220:50 | carry.rideHopper | friction | 6 | $8,500,000 | saves 1.3 s a minute | best |
| 222:41 | crew.swarm | rate | 5 | $9,000,000 | 48:34 | random |
| 223:36 | crew.swarm | rate | 6 | $10,000,000 | 62:42 | best |
| 225:06 | crew.postRadius | convenience | 5 | $18,000,000 | 72:46 | best |
| 226:57 | crew.postCount | rate | 4 | $24,000,000 | 76:02 | best |
| 229:17 | paper.raise | value | 12 | $26,000,000 | 36:03 | best |
| 230:44 | paper.tips | value | 4 | $26,000,000 | 36:13 | best |
| 232:50 | paper.seniority | value | 6 | $28,000,000 | 18:59 | random |
| 235:10 | fan.unlock | unlock | 1 | $14,000,000 | 3:33 | gate |
| 236:32 | fan.width | rate | 1 | $26,000,000 | 39:41 | best |
| 237:59 | fan.length | rate | 1 | $32,000,000 | 39:22 | best |
| 239:45 | fan.width | rate | 2 | $33,000,000 | 41:19 | best |
| 242:10 | fan.length | rate | 2 | $38,000,000 | 38:43 | best |
| 243:37 | paper.seniority | value | 7 | $62,000,000 | 28:30 | best |
| 243:56 | fan.cooldown | rate | 1 | $48,000,000 | 33:27 | best |
| 245:53 | fan.cooldown | rate | 2 | $55,000,000 | 26:21 | best |
| 247:12 | paper.seniority | value | 8 | $62,000,000 | 26:43 | random |
| 249:53 | paper.seniority | value | 9 | $65,000,000 | 27:02 | best |
| 250:47 | paper.raise | value | 13 | $60,000,000 | 8:53 | best |

Median gap between purchases: 33 s in the first 30 minutes, 64 s after. Median payback of the levels whose worth is income: 18:59.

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
| D538 | The premium on hand-plucked sprinkles goes up to 16 times (4 before); the tweezers' later levels open one after another; five of their prices moved | twelve levels paid the reference nothing, were bought on its random fifth alone, and stood outside the payback band |
| D538 | The suction posts' last level costs $7.5 million (8.5 before) | with the tweezers' new prices the best-payback player waited 4:15 between two purchases on the house donut; the limit is 4:00 |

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
- The tweezers' own levels, which no model player plucks enough to see pay, are judged by what they pay a player who plucks without a pause (D538).
- A zone is new when it opens, not when it is finished; the major milestones are the tenths and the countdown (D199).
- "Rises smoothly" is no half hour a fifth below the highest before it; "about 40 minutes" is 44 at most (D207).
- "About 1.5 times ahead" is read on the tools' rates, at least 1.35, and never behind in play (D212).
- The rise of the payback medians and of the removal rate is read on the five seeds together (the user's answers) (D216, D228).
- Where a coin decides, a band is met on a seed when two of its three runs meet it (the user's answer) (D237).

## Changes since the previous report

| Measure | Before | Now |
|---|---|---|
| steady house share.1:00 | 0.947% · 0.959% · 0.893% (3 of 3) | 0.899% · 0.956% · 0.934% (3 of 3) |
| steady house share.2:00 | 7.652% · 7.522% · 7.178% (3 of 3) | 7.088% · 8.142% · 7.570% (3 of 3) |
| steady house share.3:00 | 28.330% · 27.882% · 26.894% (3 of 3) | 26.427% · 29.517% · 27.737% (3 of 3) |
| steady house share.4:00 | 75.429% · 75.996% · 74.081% (3 of 3) | 71.430% · 77.782% · 73.437% (3 of 3) |
| steady house finish | 4:21:54 · 4:21:41 · 4:22:57 (3 of 3) | 4:24:50 · 4:19:17 · 4:22:34 (3 of 3) |
| steady house player.share | 55.8% (from 23 min) · 59.1% (from 171 min) · 59.8% (from 28 min) (3 of 3) | 56.5% (from 27 min) · 57.5% (from 27 min) · 55.6% (from 26 min) (3 of 3) |
| steady house cadence.30-180 | 55 s · 50 s · 55 s (3 of 3) | 54 s · 56 s · 55 s (3 of 3) |
| steady house cadence.180+ | 109 s · 76 s · 113 s (3 of 3) | 111 s · 101 s · 116 s (3 of 3) |
| steady house cadence.max | 3:58 · **4:29** · **4:15** (1 of 3) | **4:12** · **4:14** · 3:33 (1 of 3) |
| steady house catalog.last | 231 of 231 levels; the last at 4:07:35, 84.065% · 231 of 231 levels; the last at 4:06:26, 81.763% · 231 of 231 levels; the last at 4:09:38, 83.641% (3 of 3) | 231 of 231 levels; the last at 4:10:47, 83.065% · 231 of 231 levels; the last at 4:04:14, 82.517% · 231 of 231 levels; the last at 4:08:48, 83.068% (3 of 3) |
| steady house novelty.median | 4:58 · 5:15 · 4:53 (3 of 3) | 5:10 · 4:53 · 4:27 (3 of 3) |
| steady house novelty.max | 13:59 · 12:13 · 13:47 (3 of 3) | 13:25 · 13:54 · 13:22 (3 of 3) |
| steady house milestone.gap | longest 11:54 (300,000 to 500,000, 1:00:16 to 1:12:09); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 12:28 (300,000 to 500,000, 0:59:55 to 1:12:24); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 12:03 (20% to 25%, 2:44:00 to 2:56:02); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) | longest 12:43 (300,000 to 500,000, 1:01:50 to 1:14:33); shortest 2:30 (1,000 to 2,000, 0:05:49 to 0:08:19) · longest 11:40 (16% to 20%, 2:28:00 to 2:39:39); shortest 2:23 (1,000 to 2,000, 0:05:54 to 0:08:17) · longest 11:51 (50% to 60%, 3:34:51 to 3:46:42); shortest 2:33 (1,000 to 2,000, 0:05:43 to 0:08:16) (3 of 3) |
| steady house milestone.floor | shortest 6:13 (1,250,000 to 1,500,000, 1:37:05 to 1:43:18) · shortest 5:52 (40% to 45%, 3:20:33 to 3:26:25) · shortest 6:25 (40% to 45%, 3:21:21 to 3:27:46) (3 of 3) | shortest 5:55 (1,250,000 to 1,500,000, 1:39:59 to 1:45:54) · shortest 6:09 (1,250,000 to 1,500,000, 1:34:41 to 1:40:50) · shortest 6:20 (40% to 45%, 3:21:07 to 3:27:27) (3 of 3) |
| steady house payback.rise.seed | **0-30: 7:27; 30-60: 13:41; 60-90: 18:54; 90-120: 19:45; 120-150: 35:16; 150-180: 27:21; 180-210: 28:31; 210-240: 41:31** · **0-30: 7:34; 30-60: 12:09; 60-90: 23:36; 90-120: 16:43; 120-150: 32:52; 150-180: 36:55; 180-210: 27:55; 210-240: 39:30** · 0-30: 6:44; 30-60: 13:06; 60-90: 20:02; 90-120: 19:43; 120-150: 33:13; 150-180: 37:17; 180-210: 30:34; 210-240: 42:36 (1 of 3) | 0-30: 7:27; 30-60: 12:27; 60-90: 16:58; 90-120: 16:40; 120-150: 37:23; 150-180: 39:30; 180-210: 38:50; 210-240: 40:30 · 0-30: 7:34; 30-60: 13:19; 60-90: 21:08; 90-120: 20:39; 120-150: 34:03; 150-180: 34:27; 180-210: 41:53; 210-240: 40:49 · **0-30: 6:44; 30-60: 13:58; 60-90: 19:21; 90-120: 18:20; 120-150: 32:16; 150-180: 45:34; 180-210: 35:26; 210-240: 40:45** (2 of 3) |
| steady house payback.outliers | **1 of 123: crew.postCount 2 at 159:39 3.2x** · 0 of 124 · 0 of 123 (2 of 3) | 0 of 123 · 0 of 125 · 0 of 123 (3 of 3) |
| steady house payback.time | 41 bought, 36 chosen, 5 random; saving 0.2 s to 4.0 s a minute, median 1.5 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 4.8 s a minute, median 1.5 s · 41 bought, 34 chosen, 7 random; saving 0.1 s to 3.9 s a minute, median 1.4 s (3 of 3) | 41 bought, 33 chosen, 8 random; saving 0.1 s to 6.0 s a minute, median 1.9 s · 41 bought, 31 chosen, 10 random; saving 0.3 s to 4.8 s a minute, median 1.4 s · 41 bought, 32 chosen, 9 random; saving 0.1 s to 3.9 s a minute, median 1.1 s (3 of 3) |
| steady house payback.unseen | 12 bought: tweezers.speed 3 at 47:47 (random), paper.premium 1 at 50:14 (random), paper.premium 2 at 59:20 (random), tweezers.speed 4 at 60:33 (random), tweezers.speed 5 at 83:45 (random), tweezers.multi 1 at 93:39 (random), paper.premium 3 at 114:10 (random), paper.premium 4 at 116:23 (random), tweezers.multi 2 at 134:07 (random), tweezers.multi 3 at 168:15 (random), tweezers.speed 6 at 173:15 (random), paper.premium 5 at 173:15 (random) · 11 bought: tweezers.speed 3 at 36:56 (random), tweezers.speed 4 at 68:52 (random), paper.premium 1 at 71:32 (random), paper.premium 2 at 80:33 (random), paper.premium 3 at 82:04 (random), paper.premium 4 at 108:30 (random), tweezers.multi 1 at 108:30 (random), paper.premium 5 at 118:32 (random), tweezers.multi 2 at 178:26 (random), tweezers.speed 5 at 180:42 (random), tweezers.speed 6 at 190:54 (random) · 12 bought: tweezers.speed 3 at 40:55 (random), paper.premium 1 at 44:52 (random), paper.premium 2 at 55:09 (random), paper.premium 3 at 68:43 (random), tweezers.speed 4 at 84:39 (random), tweezers.speed 5 at 84:39 (random), tweezers.multi 1 at 86:36 (random), tweezers.multi 2 at 93:52 (random), tweezers.speed 6 at 97:11 (random), paper.premium 4 at 145:32 (random), tweezers.multi 3 at 165:36 (random), paper.premium 5 at 165:36 (random) (3 of 3) | 12 bought: paper.premium 1 at 39:53 (random), tweezers.speed 3 at 46:47 (random), paper.premium 2 at 57:17 (random), tweezers.speed 4 at 60:32 (random), paper.premium 3 at 92:08 (random), tweezers.multi 1 at 92:38 (random), tweezers.speed 5 at 116:53 (random), paper.premium 4 at 119:44 (random), tweezers.multi 2 at 128:03 (random), tweezers.multi 3 at 139:29 (random), paper.premium 5 at 153:51 (random), tweezers.speed 6 at 167:34 (random) · 10 bought: paper.premium 1 at 39:05 (random), tweezers.speed 3 at 41:46 (random), paper.premium 2 at 78:31 (random), paper.premium 3 at 83:33 (random), tweezers.speed 4 at 111:03 (random), paper.premium 4 at 126:50 (random), paper.premium 5 at 176:40 (random), tweezers.multi 1 at 181:45 (random), tweezers.multi 2 at 186:05 (random), tweezers.speed 5 at 186:05 (random) · 12 bought: paper.premium 1 at 45:18 (random), tweezers.speed 3 at 46:21 (random), paper.premium 2 at 54:53 (random), paper.premium 3 at 68:14 (random), tweezers.speed 4 at 79:42 (random), tweezers.multi 1 at 81:31 (random), tweezers.speed 5 at 93:27 (random), tweezers.multi 2 at 93:27 (random), tweezers.multi 3 at 108:25 (random), paper.premium 4 at 143:59 (random), tweezers.speed 6 at 157:41 (random), paper.premium 5 at 157:41 (random) (3 of 3) |
| steady house tool.ahead | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.81x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) |
| steady house tool.ahead.play | brush 3.21x, scraper 1.83x, vac 1.85x, Glazier 1.37x, fan with the Glazier 2.13x · brush 3.24x, scraper 1.96x, vac 2.06x, Glazier 1.38x, fan with the Glazier 1.60x · brush 3.15x, scraper 2.14x, vac 1.72x, Glazier 1.36x, fan with the Glazier 1.97x (3 of 3) | brush 3.21x, scraper 2.57x, vac 1.59x, Glazier 1.40x, fan with the Glazier 1.92x · brush 3.24x, scraper 1.84x, vac 1.56x, Glazier 1.53x, fan with the Glazier 2.13x · brush 3.15x, scraper 2.19x, vac 1.86x, Glazier 1.41x, fan with the Glazier 2.18x (3 of 3) |
| steady house tool.ahead.shift | **brush 3.88x, scraper 1.29x, vac 1.98x, Glazier 1.18x, fan with the Glazier 1.29x** · **brush 3.97x, scraper 1.76x, vac 2.26x, Glazier 1.52x, fan with the Glazier 1.13x** · **brush 4.60x, scraper 1.68x, vac 1.94x, Glazier 1.07x, fan with the Glazier 2.01x** (0 of 3) | brush 3.88x, scraper 1.51x, vac 1.73x, Glazier 1.71x, fan with the Glazier 1.58x · **brush 3.97x, scraper 1.29x, vac 1.69x, Glazier 1.18x, fan with the Glazier 2.18x** · **brush 4.60x, scraper 1.65x, vac 1.99x, Glazier 1.61x, fan with the Glazier 1.16x** (1 of 3) |
| steady house removal.rising.seed | 5 < 21 < 52 < 72 < 129 < 217 < 278 < 380 < 543 < 579 < 706 < 1024 < 1220 < 1441 < 1691 < 1753 < 1973 < 2750 < 2918 < 3517 < 3828 < 4321 < 4597 < 5480 < 6018 < 6491 /s · **5 < 21 < 52 < 67 < 140 < 218 < 272 < 383 < 565 < 580 < 747 < 889 < 1172 < 1328 < 1724 > 1689 < 2318 < 2429 < 3042 < 3171 < 4256 > 4002 < 4889 < 5832 < 6088 > 5844 /s** · **5 < 21 < 50 < 69 < 131 < 192 < 269 < 433 < 500 < 570 < 649 < 870 < 1254 < 1374 < 1628 < 1665 < 2068 < 2334 < 3010 < 3408 < 4023 > 3616 < 5145 < 5505 > 5134 < 7633 /s** (1 of 3) | **5 < 21 < 52 < 72 < 131 < 190 < 242 < 337 < 507 < 528 < 686 < 941 < 1196 < 1251 < 1753 > 1606 < 2081 < 2239 < 2812 < 3381 < 3610 > 3501 < 4866 < 5393 < 5511 < 7435 /s** · **5 < 21 < 52 < 70 < 142 < 211 < 317 < 448 < 546 < 616 < 767 < 1069 < 1332 < 1499 < 1555 < 1930 < 2158 < 2717 < 2890 < 3509 < 3940 < 4430 > 4360 < 6143 > 6060 /s** · **5 < 21 < 50 < 69 < 135 < 210 < 270 < 452 < 542 > 528 < 685 < 997 < 1224 < 1233 < 1590 < 1665 < 2383 < 2465 < 2971 < 2983 < 4142 > 3792 < 4747 < 5294 < 5676 < 7370 /s** (0 of 3) |
| steady house tickets.pace | 36 by 261:54, one every 6:40; 40 done · 36 by 261:41, one every 6:39; 40 done · 36 by 262:57, one every 6:42; 40 done (3 of 3) | 36 by 264:50, one every 6:45; 40 done · 36 by 259:17, one every 6:35; 40 done · 36 by 262:34, one every 6:43; 40 done (3 of 3) |
| steady house finds.pace | 24 by 261:54, one every 10:55 · 22 by 261:41, one every 11:54 · **21 by 262:57, one every 12:31** (2 of 3) | **22 by 264:50, one every 12:02** · 23 by 259:17, one every 11:16 · 24 by 262:34, one every 10:56 (2 of 3) |
| steady house loops.15 | longest gap 11:50 · longest gap 10:10 · longest gap 7:36 (3 of 3) | longest gap 10:41 · longest gap 9:27 · longest gap 9:01 (3 of 3) |
| steady house loops.45 | longest gap 11:50 · longest gap 11:32 · longest gap 12:03 (3 of 3) | longest gap 11:01 · longest gap 11:30 · longest gap 11:51 (3 of 3) |
| steady house stars.share | 161 by 261:54 (71%); 16 perks taken · 157 by 261:41 (69%); 16 perks taken · 155 by 262:57 (68%); 15 perks taken (3 of 3) | 157 by 264:50 (69%); 16 perks taken · 159 by 259:17 (70%); 16 perks taken · 161 by 262:34 (71%); 16 perks taken (3 of 3) |
| steady 11 share.1:00 | 0.958% · 0.937% · 0.909% (3 of 3) | 0.993% · 0.954% · 0.862% (3 of 3) |
| steady 11 share.2:00 | 8.520% · 8.042% · 8.310% (3 of 3) | 8.083% · 8.447% · 8.017% (3 of 3) |
| steady 11 share.3:00 | 30.419% · 29.983% · 30.235% (3 of 3) | 27.708% · 29.255% · 27.719% (3 of 3) |
| steady 11 share.4:00 | 79.932% · 79.983% · 78.081% (3 of 3) | 72.951% · 77.110% · 74.581% (3 of 3) |
| steady 11 finish | 4:17:07 · 4:18:09 · 4:20:01 (3 of 3) | 4:23:46 · 4:19:31 · 4:24:34 (3 of 3) |
| steady 11 player.share | 58.0% (from 23 min) · 58.4% (from 26 min) · 55.6% (from 26 min) (3 of 3) | 57.1% (from 23 min) · 57.6% (from 24 min) · 55.4% (from 27 min) (3 of 3) |
| steady 11 cadence.30-180 | 53 s · 53 s · 55 s (3 of 3) | 54 s · 53 s · 56 s (3 of 3) |
| steady 11 cadence.180+ | 101 s · 116 s · 115 s (3 of 3) | 111 s · 119 s · 113 s (3 of 3) |
| steady 11 cadence.max | 3:49 · 3:30 · 3:16 (3 of 3) | 3:53 · **4:04** · 3:57 (2 of 3) |
| steady 11 catalog.last | 231 of 231 levels; the last at 4:02:03, 81.879% · 231 of 231 levels; the last at 4:01:17, 81.412% · 231 of 231 levels; the last at 4:07:15, 87.070% (3 of 3) | 231 of 231 levels; the last at 4:12:05, 86.450% · 231 of 231 levels; the last at 4:05:53, 83.955% · 231 of 231 levels; the last at 4:08:37, 83.771% (3 of 3) |
| steady 11 novelty.median | 4:59 · 5:04 · 5:14 (3 of 3) | 4:43 · 4:15 · 5:17 (3 of 3) |
| steady 11 novelty.max | 14:35 · 14:32 · 12:58 (3 of 3) | 13:59 · 14:51 · **15:34** (2 of 3) |
| steady 11 milestone.gap | longest 11:45 (20% to 25%, 2:37:44 to 2:49:29); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:04 (100,000 to 200,000, 0:40:56 to 0:53:00); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 11:52 (100,000 to 200,000, 0:41:54 to 0:53:46); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) | longest 13:04 (20% to 25%, 2:41:59 to 2:55:03); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:03 (60% to 70%, 3:41:45 to 3:53:47); shortest 2:22 (1,000 to 2,000, 0:05:45 to 0:08:06) · longest 12:29 (16% to 20%, 2:29:30 to 2:41:59); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) (3 of 3) |
| steady 11 milestone.floor | shortest 6:30 (1,250,000 to 1,500,000, 1:34:04 to 1:40:34) · shortest 6:44 (1,250,000 to 1,500,000, 1:35:37 to 1:42:21) · shortest 6:21 (1,250,000 to 1,500,000, 1:33:55 to 1:40:15) (3 of 3) | shortest 5:49 (1,250,000 to 1,500,000, 1:36:50 to 1:42:39) · shortest 6:08 (45% to 50%, 3:24:10 to 3:30:18) · shortest 6:53 (45% to 50%, 3:27:09 to 3:34:02) (3 of 3) |
| steady 11 payback.rise.seed | **0-30: 6:57; 30-60: 14:01; 60-90: 19:23; 90-120: 18:47; 120-150: 34:22; 150-180: 42:41; 180-210: 51:48; 210-240: 39:16** · 0-30: 8:12; 30-60: 12:39; 60-90: 20:25; 90-120: 18:49; 120-150: 35:00; 150-180: 39:56; 180-210: 42:12; 210-240: 37:24 · **0-30: 7:30; 30-60: 14:55; 60-90: 23:12; 90-120: 19:35; 120-150: 33:00; 150-180: 40:19; 180-210: 45:43; 210-240: 39:46** (1 of 3) | 0-30: 6:57; 30-60: 14:01; 60-90: 20:38; 90-120: 20:03; 120-150: 31:32; 150-180: 41:04; 180-210: 38:39; 210-240: 43:44 · 0-30: 8:12; 30-60: 13:45; 60-90: 22:51; 90-120: 18:53; 120-150: 35:07; 150-180: 37:26; 180-210: 42:34; 210-240: 36:02 · 0-30: 7:30; 30-60: 16:29; 60-90: 21:15; 90-120: 20:10; 120-150: 36:03; 150-180: 41:37; 180-210: 41:24; 210-240: 40:43 (3 of 3) |
| steady 11 payback.time | 41 bought, 29 chosen, 12 random; saving 0.4 s to 4.6 s a minute, median 1.3 s · 41 bought, 29 chosen, 12 random; saving 0.1 s to 4.0 s a minute, median 1.6 s · 41 bought, 33 chosen, 8 random; saving 0.1 s to 3.9 s a minute, median 1.4 s (3 of 3) | 41 bought, 31 chosen, 10 random; saving 0.2 s to 4.9 s a minute, median 1.6 s · 41 bought, 28 chosen, 13 random; saving 0.1 s to 3.9 s a minute, median 1.5 s · 41 bought, 34 chosen, 7 random; saving 0.2 s to 3.9 s a minute, median 1.3 s (3 of 3) |
| steady 11 payback.unseen | 12 bought: tweezers.speed 3 at 88:31 (random), tweezers.speed 4 at 91:21 (random), paper.premium 1 at 91:51 (random), paper.premium 2 at 92:46 (random), tweezers.speed 5 at 104:17 (random), tweezers.multi 1 at 116:06 (random), tweezers.speed 6 at 147:12 (random), paper.premium 3 at 150:21 (random), tweezers.multi 2 at 159:19 (random), tweezers.multi 3 at 161:11 (random), paper.premium 4 at 164:52 (random), paper.premium 5 at 176:08 (random) · 12 bought: tweezers.speed 3 at 37:01 (random), paper.premium 1 at 52:42 (random), paper.premium 2 at 63:21 (random), tweezers.speed 4 at 71:15 (random), tweezers.speed 5 at 78:44 (random), paper.premium 3 at 85:13 (random), tweezers.multi 1 at 90:39 (random), paper.premium 4 at 104:21 (random), paper.premium 5 at 110:11 (random), tweezers.speed 6 at 110:50 (random), tweezers.multi 2 at 147:49 (random), tweezers.multi 3 at 147:49 (random) · 12 bought: tweezers.speed 3 at 48:18 (random), paper.premium 1 at 50:05 (random), paper.premium 2 at 83:48 (random), paper.premium 3 at 105:40 (random), tweezers.speed 4 at 105:40 (random), paper.premium 4 at 108:56 (random), tweezers.speed 5 at 116:43 (random), tweezers.multi 1 at 117:13 (random), tweezers.multi 2 at 118:50 (random), paper.premium 5 at 122:30 (random), tweezers.multi 3 at 133:26 (random), tweezers.speed 6 at 145:51 (random) (3 of 3) | 12 bought: paper.premium 1 at 44:22 (random), tweezers.speed 3 at 84:32 (random), paper.premium 2 at 113:41 (random), tweezers.speed 4 at 140:51 (random), tweezers.multi 1 at 141:44 (random), paper.premium 3 at 153:43 (random), tweezers.multi 2 at 156:35 (random), paper.premium 4 at 157:05 (random), paper.premium 5 at 170:11 (random), tweezers.multi 3 at 172:11 (random), tweezers.speed 5 at 174:50 (random), tweezers.speed 6 at 188:10 (random) · 12 bought: paper.premium 1 at 45:07 (random), paper.premium 2 at 52:18 (random), tweezers.speed 3 at 53:19 (random), tweezers.speed 4 at 71:07 (random), tweezers.multi 1 at 75:11 (random), paper.premium 3 at 75:41 (random), tweezers.speed 5 at 77:50 (random), tweezers.multi 2 at 83:47 (random), tweezers.multi 3 at 107:58 (random), paper.premium 4 at 122:22 (random), tweezers.speed 6 at 147:13 (random), paper.premium 5 at 155:25 (random) · 12 bought: paper.premium 1 at 48:51 (random), paper.premium 2 at 64:58 (random), tweezers.speed 3 at 76:29 (random), tweezers.speed 4 at 77:14 (random), tweezers.multi 1 at 78:15 (random), paper.premium 3 at 98:43 (random), tweezers.speed 5 at 98:43 (random), tweezers.multi 2 at 113:39 (random), tweezers.multi 3 at 114:39 (random), paper.premium 4 at 122:35 (random), tweezers.speed 6 at 145:44 (random), paper.premium 5 at 149:31 (random) (3 of 3) |
| steady 11 tool.ahead | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) |
| steady 11 tool.ahead.play | brush 3.23x, scraper 2.02x, vac 1.54x, Glazier 1.34x, fan with the Glazier 2.02x · brush 3.31x, scraper 2.04x, vac 1.57x, Glazier 1.26x, fan with the Glazier 1.75x · brush 3.17x, scraper 1.58x, vac 1.39x, Glazier 1.34x, fan with the Glazier 1.46x (3 of 3) | brush 3.23x, scraper 2.02x, vac 2.07x, Glazier 1.31x, fan with the Glazier 1.69x · brush 3.31x, scraper 1.72x, vac 1.53x, Glazier 1.42x, fan with the Glazier 2.16x · brush 3.17x, scraper 1.58x, vac 1.61x, Glazier 1.28x, fan with the Glazier 3.01x (3 of 3) |
| steady 11 tool.ahead.shift | **brush 3.93x, scraper 1.77x, vac 1.68x, Glazier 1.18x, fan with the Glazier 1.39x** · **brush 4.78x, scraper 1.58x, vac 1.79x, Glazier 1.16x, fan with the Glazier 1.12x** · **brush 3.95x, scraper 1.25x, vac 1.56x, Glazier 1.42x, fan with the Glazier 1.22x** (0 of 3) | **brush 3.93x, scraper 1.77x, vac 2.77x, Glazier 1.20x, fan with the Glazier 1.32x** · brush 4.78x, scraper 1.56x, vac 1.70x, Glazier 1.46x, fan with the Glazier 1.99x · **brush 3.95x, scraper 1.25x, vac 1.66x, Glazier 1.66x, fan with the Glazier 1.63x** (1 of 3) |
| steady 11 removal.rising.seed | 5 < 22 < 53 < 70 < 140 < 211 < 327 < 493 < 559 < 576 < 853 < 1151 < 1370 < 1415 < 1690 < 2080 < 2205 < 2706 < 3113 < 3819 < 3860 < 4770 < 4993 < 5370 < 7293 /s · **5 < 23 < 52 < 76 < 129 < 205 < 285 < 429 < 567 < 594 < 745 < 1099 < 1251 < 1502 < 1618 < 1806 < 2430 < 2882 < 3296 < 3723 > 3672 < 4920 < 5311 > 5259 < 7391 /s** · **5 < 22 < 52 < 73 < 118 < 207 < 348 < 491 < 524 < 635 < 788 < 1089 < 1400 < 1643 > 1515 < 2071 < 2368 < 2483 < 3254 < 3482 < 3513 < 4532 < 4891 < 5382 < 6353 /s** (1 of 3) | 5 < 22 < 53 < 70 < 144 < 226 < 252 < 389 < 539 < 604 < 797 < 1132 < 1175 < 1461 < 1478 < 1673 < 2056 < 2432 < 2837 < 3502 < 3751 < 3877 < 4444 < 5278 < 5744 < 6858 /s · 5 < 23 < 52 < 75 < 130 < 215 < 309 < 483 < 568 < 585 < 849 < 1129 < 1167 < 1277 < 1597 < 1884 < 2239 < 2731 < 2964 < 3714 < 4029 < 4436 < 4464 < 5448 < 6794 /s · **5 < 22 < 52 < 73 < 117 < 184 < 306 < 480 < 557 > 536 < 888 < 980 < 1322 < 1342 < 1546 < 1761 < 2069 < 2276 < 3143 < 3384 < 3429 < 3997 < 4941 < 5642 > 5631 < 6409 /s** (2 of 3) |
| steady 11 tickets.pace | 36 by 257:07, one every 6:32; 40 done · 36 by 258:09, one every 6:31; 40 done · 36 by 260:01, one every 6:35; 40 done (3 of 3) | 36 by 263:46, one every 6:44; 39 done · 36 by 259:31, one every 6:37; 40 done · 36 by 264:34, one every 6:41; 40 done (3 of 3) |
| steady 11 finds.pace | 25 by 257:07, one every 10:17 · 24 by 258:09, one every 10:45 · 25 by 260:01, one every 10:24 (3 of 3) | 24 by 263:46, one every 10:59 · 24 by 259:31, one every 10:49 · 24 by 264:34, one every 11:01 (3 of 3) |
| steady 11 loops.15 | longest gap 8:00 · longest gap 9:54 · longest gap 7:53 (3 of 3) | longest gap 9:00 · longest gap 11:17 · longest gap 8:33 (3 of 3) |
| steady 11 loops.45 | longest gap 11:45 · longest gap 11:05 · longest gap 11:32 (3 of 3) | longest gap 12:44 · longest gap 11:17 · longest gap 12:06 (3 of 3) |
| steady 11 stars.share | 164 by 257:07 (72%); 16 perks taken · 161 by 258:09 (71%); 16 perks taken · 164 by 260:01 (72%); 16 perks taken (3 of 3) | 160 by 263:46 (70%); 16 perks taken · 162 by 259:31 (71%); 16 perks taken · 162 by 264:34 (71%); 16 perks taken (3 of 3) |
| steady 22 share.1:00 | 0.848% · 0.885% · 0.931% (3 of 3) | 0.839% · 0.836% · 0.892% (3 of 3) |
| steady 22 share.2:00 | 6.928% · 7.731% · 7.485% (3 of 3) | 7.978% · 7.952% · 8.095% (3 of 3) |
| steady 22 share.3:00 | 26.970% · 29.160% · 28.713% (3 of 3) | 28.210% · 28.831% · 29.434% (3 of 3) |
| steady 22 share.4:00 | 72.851% · 75.972% · 76.370% (3 of 3) | 76.042% · 77.596% · 74.521% (3 of 3) |
| steady 22 finish | 4:23:08 · 4:21:16 · 4:20:29 (3 of 3) | 4:21:17 · 4:20:47 · 4:23:30 (3 of 3) |
| steady 22 player.share | 58.2% (from 26 min) · 59.1% (from 27 min) · 60.6% (from 170 min) (3 of 3) | 57.2% (from 29 min) · 57.1% (from 27 min) · 60.3% (from 25 min) (3 of 3) |
| steady 22 cadence.30-180 | 57 s · 52 s · 50 s (3 of 3) | 55 s · 53 s · 53 s (3 of 3) |
| steady 22 cadence.180+ | 89 s · **123 s** · 113 s (2 of 3) | 109 s · 113 s · 99 s (3 of 3) |
| steady 22 cadence.max | 3:41 · 3:46 · **5:03** (2 of 3) | 3:41 · 3:41 · **4:24** (2 of 3) |
| steady 22 catalog.last | 231 of 231 levels; the last at 4:08:38, 83.333% · 231 of 231 levels; the last at 4:07:08, 82.872% · 231 of 231 levels; the last at 4:04:44, 82.113% (3 of 3) | 231 of 231 levels; the last at 4:06:45, 83.027% · 231 of 231 levels; the last at 4:07:08, 85.033% · 231 of 231 levels; the last at 4:08:20, 83.121% (3 of 3) |
| steady 22 novelty.median | 4:58 · 5:13 · 4:45 (3 of 3) | 5:13 · 5:12 · 5:17 (3 of 3) |
| steady 22 novelty.max | 12:51 · 12:53 · 13:29 (3 of 3) | 13:18 · 12:11 · 13:30 (3 of 3) |
| steady 22 milestone.gap | longest 13:26 (100,000 to 200,000, 0:42:26 to 0:55:52); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:03 (100,000 to 200,000, 0:42:23 to 0:54:26); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 11:59 (20% to 25%, 2:41:33 to 2:53:31); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) | longest 13:05 (16% to 20%, 2:29:45 to 2:42:50); shortest 2:18 (1,000 to 2,000, 0:05:50 to 0:08:08) · longest 12:43 (100,000 to 200,000, 0:42:22 to 0:55:05); shortest 2:31 (1,000 to 2,000, 0:05:56 to 0:08:28) · longest 11:49 (16% to 20%, 2:28:42 to 2:40:31); shortest 2:31 (1,000 to 2,000, 0:05:50 to 0:08:21) (3 of 3) |
| steady 22 milestone.floor | shortest 6:04 (40% to 45%, 3:22:04 to 3:28:08) · shortest 6:25 (40% to 45%, 3:18:41 to 3:25:06) · shortest 6:19 (1,250,000 to 1,500,000, 1:37:32 to 1:43:52) (3 of 3) | shortest 6:12 (1,250,000 to 1,500,000, 1:36:28 to 1:42:40) · shortest 5:36 (40% to 45%, 3:18:09 to 3:23:44) · shortest 6:43 (1,250,000 to 1,500,000, 1:35:12 to 1:41:55) (3 of 3) |
| steady 22 payback.min | 44.6 s · 94.9 s · 77.9 s (3 of 3) | 77.9 s · 94.9 s · 77.9 s (3 of 3) |
| steady 22 payback.rise.seed | **0-30: 6:43; 30-60: 12:28; 60-90: 17:46; 90-120: 15:53; 120-150: 30:45; 150-180: 34:42; 180-210: 26:09; 210-240: 40:26** · **0-30: 7:11; 30-60: 15:12; 60-90: 22:30; 90-120: 18:36; 120-150: 33:33; 150-180: 37:36; 180-210: 44:28; 210-240: 45:06** · 0-30: 7:03; 30-60: 13:34; 60-90: 21:30; 90-120: 22:18; 120-150: 34:42; 150-180: 29:57; 180-210: 40:10; 210-240: 40:42 (1 of 3) | 0-30: 6:43; 30-60: 11:43; 60-90: 18:55; 90-120: 18:13; 120-150: 32:19; 150-180: 43:36; 180-210: 43:39; 210-240: 39:14 · **0-30: 7:11; 30-60: 13:23; 60-90: 20:31; 90-120: 19:10; 120-150: 28:48; 150-180: 36:58; 180-210: 50:29; 210-240: 42:11** · 0-30: 7:03; 30-60: 13:19; 60-90: 20:45; 90-120: 18:12; 120-150: 27:49; 150-180: 29:27; 180-210: 36:33; 210-240: 41:55 (2 of 3) |
| steady 22 payback.outliers | 0 of 125 · 0 of 123 · 0 of 123 (3 of 3) | **1 of 123: ride.deck 1 at 151:37 3.9x** · 0 of 123 · 0 of 123 (2 of 3) |
| steady 22 payback.time | 41 bought, 30 chosen, 11 random; saving 0.0 s to 3.9 s a minute, median 1.4 s · 41 bought, 27 chosen, 14 random; saving 0.0 s to 5.7 s a minute, median 1.5 s · 41 bought, 29 chosen, 12 random; saving 0.1 s to 4.3 s a minute, median 1.6 s (3 of 3) | 41 bought, 31 chosen, 10 random; saving 0.2 s to 3.9 s a minute, median 1.6 s · 41 bought, 30 chosen, 11 random; saving 0.0 s to 5.7 s a minute, median 1.2 s · 41 bought, 28 chosen, 13 random; saving 0.2 s to 4.3 s a minute, median 1.0 s (3 of 3) |
| steady 22 payback.unseen | 10 bought: tweezers.speed 3 at 39:31 (random), paper.premium 1 at 39:54 (random), paper.premium 2 at 60:07 (random), tweezers.speed 4 at 66:56 (random), tweezers.multi 1 at 73:23 (random), tweezers.multi 2 at 81:00 (random), tweezers.multi 3 at 103:54 (random), paper.premium 3 at 118:43 (random), paper.premium 4 at 118:43 (random), paper.premium 5 at 133:22 (random) · 12 bought: tweezers.speed 3 at 48:46 (random), paper.premium 1 at 53:51 (random), paper.premium 2 at 55:59 (random), tweezers.speed 4 at 74:37 (random), tweezers.speed 5 at 83:38 (random), paper.premium 3 at 90:10 (random), paper.premium 4 at 90:40 (random), tweezers.speed 6 at 98:55 (random), tweezers.multi 1 at 101:48 (random), tweezers.multi 2 at 109:57 (random), paper.premium 5 at 120:43 (random), tweezers.multi 3 at 121:13 (random) · 12 bought: tweezers.speed 3 at 38:05 (random), paper.premium 1 at 54:50 (random), paper.premium 2 at 63:15 (random), tweezers.speed 4 at 78:13 (random), paper.premium 3 at 86:09 (random), tweezers.multi 1 at 98:05 (random), tweezers.multi 2 at 107:30 (random), tweezers.speed 5 at 117:59 (random), tweezers.multi 3 at 133:36 (random), tweezers.speed 6 at 157:48 (random), paper.premium 4 at 159:31 (random), paper.premium 5 at 166:50 (random) (3 of 3) | 12 bought: paper.premium 1 at 40:28 (random), tweezers.speed 3 at 45:15 (random), paper.premium 2 at 57:55 (random), tweezers.speed 4 at 66:27 (random), tweezers.multi 1 at 66:57 (random), tweezers.speed 5 at 80:59 (random), paper.premium 3 at 86:14 (random), tweezers.multi 2 at 95:22 (random), tweezers.multi 3 at 118:58 (random), tweezers.speed 6 at 118:58 (random), paper.premium 4 at 145:48 (random), paper.premium 5 at 160:35 (random) · 12 bought: paper.premium 1 at 41:00 (random), tweezers.speed 3 at 46:32 (random), paper.premium 2 at 55:13 (random), tweezers.speed 4 at 77:34 (random), paper.premium 3 at 91:17 (random), tweezers.multi 1 at 101:08 (random), tweezers.speed 5 at 101:44 (random), tweezers.multi 2 at 111:03 (random), paper.premium 4 at 122:23 (random), tweezers.multi 3 at 153:33 (random), tweezers.speed 6 at 153:33 (random), paper.premium 5 at 161:52 (random) · 12 bought: paper.premium 1 at 41:44 (random), tweezers.speed 3 at 44:44 (random), paper.premium 2 at 58:56 (random), tweezers.speed 4 at 60:34 (random), tweezers.multi 1 at 71:34 (random), paper.premium 3 at 77:57 (random), tweezers.speed 5 at 79:18 (random), tweezers.multi 2 at 86:59 (random), tweezers.multi 3 at 99:39 (random), tweezers.speed 6 at 122:06 (random), paper.premium 4 at 150:45 (random), paper.premium 5 at 171:53 (random) (3 of 3) |
| steady 22 tool.ahead | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.45x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) |
| steady 22 tool.ahead.play | brush 3.27x, scraper 1.92x, vac 1.55x, Glazier 1.47x, fan with the Glazier 2.23x · brush 3.14x, scraper 2.07x, vac 1.41x, Glazier 1.34x, fan with the Glazier 1.45x · brush 3.12x, scraper 2.20x, vac 1.90x, Glazier 1.38x, fan with the Glazier 1.90x (3 of 3) | brush 3.27x, scraper 1.77x, vac 1.90x, Glazier 1.27x, fan with the Glazier 2.13x · brush 3.14x, scraper 2.12x, vac 1.36x, Glazier 1.37x, fan with the Glazier 1.95x · brush 3.12x, scraper 2.13x, vac 1.38x, Glazier 1.33x, fan with the Glazier 1.58x (3 of 3) |
| steady 22 tool.ahead.shift | brush 3.93x, scraper 1.56x, vac 1.66x, Glazier 1.41x, fan with the Glazier 1.52x · **brush 4.36x, scraper 1.98x, vac 1.50x, Glazier 1.27x, fan with the Glazier 1.11x** · brush 3.92x, scraper 1.83x, vac 1.84x, Glazier 1.40x, fan with the Glazier 1.44x (2 of 3) | **brush 3.93x, scraper 1.54x, vac 2.02x, Glazier 1.27x, fan with the Glazier 1.55x** · **brush 4.36x, scraper 1.76x, vac 1.34x, Glazier 1.36x, fan with the Glazier 1.63x** · **brush 3.92x, scraper 1.49x, vac 1.49x, Glazier 1.38x, fan with the Glazier 1.32x** (0 of 3) |
| steady 22 removal.rising.seed | **5 < 22 < 49 < 68 < 109 < 193 < 259 < 432 < 525 > 499 < 663 < 806 < 1073 < 1381 < 1743 > 1593 < 2176 < 2528 < 2600 < 3531 < 4043 > 3573 < 4803 < 5474 < 6496 < 7021 /s** · **5 < 20 < 47 < 70 < 125 < 197 < 293 < 444 < 541 < 584 < 697 < 1025 < 1262 < 1472 < 1610 < 1874 < 2312 < 2690 > 2675 < 3469 < 3901 < 4106 < 4962 < 5397 < 5929 /s** · **5 < 22 < 47 < 68 < 127 < 218 < 287 < 361 < 548 < 567 < 703 < 965 < 1309 < 1425 < 1735 < 1767 < 2158 < 2722 < 2757 < 3601 < 3896 > 3776 < 5018 < 5907 < 6420 /s** (0 of 3) | **5 < 22 < 49 < 66 < 114 < 184 < 271 < 452 < 554 < 591 < 777 < 1094 < 1180 < 1457 < 1591 > 1503 < 2251 < 2611 < 3013 < 3661 > 3623 < 4015 < 4877 < 5857 < 5901 < 6379 /s** · **5 < 20 < 47 < 70 < 115 < 181 < 314 < 471 < 577 < 596 < 689 < 1079 < 1104 < 1435 < 1680 < 1794 < 2305 < 2615 < 3037 < 3742 < 4057 < 4138 < 4550 < 6009 > 5251 /s** · **5 < 22 < 47 < 69 < 125 < 198 < 306 < 460 < 564 < 581 < 794 < 1065 < 1156 < 1473 < 1676 < 1830 < 2347 < 2691 < 2967 < 3222 < 3620 < 4173 > 4116 < 5511 > 5442 < 6549 /s** (0 of 3) |
| steady 22 tickets.pace | 36 by 263:08, one every 6:43; 40 done · 36 by 261:16, one every 6:38; 40 done · 36 by 260:29, one every 6:39; 40 done (3 of 3) | 36 by 261:17, one every 6:38; 40 done · 36 by 260:47, one every 6:36; 40 done · 36 by 263:30, one every 6:41; 40 done (3 of 3) |
| steady 22 finds.pace | 22 by 263:08, one every 11:58 · 24 by 261:16, one every 10:53 · 25 by 260:29, one every 10:25 (3 of 3) | 23 by 261:17, one every 11:22 · 25 by 260:47, one every 10:26 · 22 by 263:30, one every 11:59 (3 of 3) |
| steady 22 loops.15 | longest gap 10:13 · longest gap 11:16 · longest gap 7:42 (3 of 3) | longest gap 8:25 · longest gap 7:44 · longest gap 11:49 (3 of 3) |
| steady 22 loops.45 | longest gap 10:16 · longest gap 11:18 · longest gap 10:32 (3 of 3) | longest gap 11:52 · longest gap 12:00 · longest gap 11:49 (3 of 3) |
| steady 22 stars.share | 158 by 263:08 (69%); 16 perks taken · 162 by 261:16 (71%); 16 perks taken · 164 by 260:29 (72%); 16 perks taken (3 of 3) | 160 by 261:17 (70%); 16 perks taken · 164 by 260:47 (72%); 16 perks taken · 157 by 263:30 (69%); 16 perks taken (3 of 3) |
| steady 33 share.1:00 | 0.966% · 0.989% · 0.956% (3 of 3) | 0.980% · 0.976% · 0.913% (3 of 3) |
| steady 33 share.2:00 | 8.546% · 9.085% · 8.190% (3 of 3) | 8.015% · 8.656% · 7.111% (3 of 3) |
| steady 33 share.3:00 | 29.201% · 32.562% · 29.352% (3 of 3) | 27.001% · 30.192% · 28.690% (3 of 3) |
| steady 33 share.4:00 | 78.683% · **84.295%** · 77.288% (2 of 3) | 73.729% · 79.271% · 76.931% (3 of 3) |
| steady 33 finish | 4:19:32 · **4:14:58** · 4:19:24 (2 of 3) | 4:23:27 · 4:18:55 · 4:22:18 (3 of 3) |
| steady 33 player.share | 60.5% (from 108 min) · 60.1% (from 25 min) · 60.1% (from 25 min) (3 of 3) | 59.7% (from 23 min) · 58.3% (from 26 min) · 58.5% (from 28 min) (3 of 3) |
| steady 33 cadence.30-180 | 51 s · 52 s · 53 s (3 of 3) | 54 s · 52 s · 55 s (3 of 3) |
| steady 33 cadence.180+ | 90 s · 106 s · 101 s (3 of 3) | 113 s · 116 s · 114 s (3 of 3) |
| steady 33 cadence.max | **4:00** · **5:05** · **4:05** (0 of 3) | **4:29** · 3:19 · **4:02** (1 of 3) |
| steady 33 catalog.last | 231 of 231 levels; the last at 4:04:50, 83.773% · 231 of 231 levels; the last at 4:00:17, 84.751% · 231 of 231 levels; the last at 4:04:39, 82.493% (3 of 3) | 231 of 231 levels; the last at 4:07:05, 81.052% · 231 of 231 levels; the last at 4:03:58, 82.994% · 231 of 231 levels; the last at 4:07:45, 85.176% (3 of 3) |
| steady 33 novelty.median | 5:27 · 4:53 · 4:42 (3 of 3) | 5:28 · 4:34 · 5:04 (3 of 3) |
| steady 33 novelty.max | 12:42 · 13:06 · 12:51 (3 of 3) | 13:25 · **15:34** · 14:27 (2 of 3) |
| steady 33 milestone.gap | longest 12:42 (16% to 20%, 2:28:14 to 2:40:56); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 12:15 (16% to 20%, 2:23:28 to 2:35:43); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:01 (16% to 20%, 2:27:57 to 2:39:59); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) | longest 12:50 (16% to 20%, 2:30:45 to 2:43:36); shortest 2:29 (1,000 to 2,000, 0:05:55 to 0:08:23) · longest 12:06 (20% to 25%, 2:37:59 to 2:50:05); shortest 2:30 (1,000 to 2,000, 0:05:50 to 0:08:20) · longest 12:03 (50% to 60%, 3:31:34 to 3:43:36); shortest 2:31 (1,000 to 2,000, 0:05:53 to 0:08:24) (3 of 3) |
| steady 33 milestone.floor | shortest 6:21 (1,250,000 to 1,500,000, 1:33:58 to 1:40:19) · shortest 6:36 (40% to 45%, 3:12:20 to 3:18:55) · shortest 6:30 (40% to 45%, 3:18:13 to 3:24:43) (3 of 3) | shortest 6:34 (1,250,000 to 1,500,000, 1:36:00 to 1:42:34) · shortest 6:32 (1,250,000 to 1,500,000, 1:33:27 to 1:39:59) · shortest 6:11 (40% to 45%, 3:18:41 to 3:24:52) (3 of 3) |
| steady 33 payback.rise.seed | 0-30: 7:16; 30-60: 14:01; 60-90: 21:21; 90-120: 21:05; 120-150: 39:30; 150-180: 37:57; 180-210: 43:53; 210-240: 40:59 · **0-30: 6:57; 30-60: 13:21; 60-90: 20:46; 90-120: 21:52; 120-150: 22:38; 150-180: 44:50; 180-210: 45:29; 210-240: 34:38** · **0-30: 8:01; 30-60: 13:29; 60-90: 21:16; 90-120: 19:03; 120-150: 34:15; 150-180: 43:27; 180-210: 33:51; 210-240: 39:50** (1 of 3) | **0-30: 7:16; 30-60: 15:09; 60-90: 19:19; 90-120: 19:19; 120-150: 33:43; 150-180: 37:21; 180-210: 25:06; 210-240: 42:21** · **0-30: 6:57; 30-60: 13:02; 60-90: 21:05; 90-120: 17:17; 120-150: 27:16; 150-180: 33:50; 180-210: 49:56; 210-240: 37:39** · **0-30: 8:01; 30-60: 13:21; 60-90: 20:38; 90-120: 20:49; 120-150: 32:08; 150-180: 34:32; 180-210: 45:37; 210-240: 39:39** (0 of 3) |
| steady 33 payback.time | 41 bought, 32 chosen, 9 random; saving 0.2 s to 4.0 s a minute, median 1.3 s · 41 bought, 31 chosen, 10 random; saving 0.2 s to 5.1 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.3 s to 4.0 s a minute, median 1.2 s (3 of 3) | 41 bought, 30 chosen, 11 random; saving 0.2 s to 4.0 s a minute, median 1.4 s · 41 bought, 30 chosen, 11 random; saving 0.2 s to 5.1 s a minute, median 1.2 s · 41 bought, 34 chosen, 7 random; saving 0.1 s to 4.0 s a minute, median 1.5 s (3 of 3) |
| steady 33 payback.unseen | 12 bought: tweezers.speed 3 at 40:18 (random), paper.premium 1 at 43:24 (random), paper.premium 2 at 58:41 (random), tweezers.speed 4 at 62:30 (random), paper.premium 3 at 74:05 (random), tweezers.multi 1 at 89:04 (random), paper.premium 4 at 92:41 (random), tweezers.speed 5 at 95:33 (random), tweezers.multi 2 at 98:05 (random), tweezers.speed 6 at 109:37 (random), tweezers.multi 3 at 110:08 (random), paper.premium 5 at 116:52 (random) · 12 bought: tweezers.speed 3 at 44:47 (random), paper.premium 1 at 45:45 (random), paper.premium 2 at 55:05 (random), paper.premium 3 at 91:12 (random), paper.premium 4 at 92:18 (random), tweezers.speed 4 at 93:34 (random), tweezers.multi 1 at 93:34 (random), tweezers.multi 2 at 95:19 (random), tweezers.speed 5 at 109:03 (random), paper.premium 5 at 144:17 (random), tweezers.speed 6 at 148:41 (random), tweezers.multi 3 at 159:09 (random) · 12 bought: tweezers.speed 3 at 82:51 (random), paper.premium 1 at 87:39 (random), paper.premium 2 at 87:39 (random), tweezers.speed 4 at 89:12 (random), tweezers.multi 1 at 91:11 (random), tweezers.multi 2 at 101:42 (random), tweezers.speed 5 at 109:35 (random), paper.premium 3 at 147:58 (random), paper.premium 4 at 158:41 (random), paper.premium 5 at 169:45 (random), tweezers.multi 3 at 169:45 (random), tweezers.speed 6 at 169:45 (random) (3 of 3) | 12 bought: paper.premium 1 at 41:35 (random), paper.premium 2 at 42:58 (random), tweezers.speed 3 at 50:49 (random), tweezers.speed 4 at 61:37 (random), paper.premium 3 at 67:57 (random), tweezers.multi 1 at 91:36 (random), tweezers.speed 5 at 94:14 (random), tweezers.multi 2 at 108:51 (random), tweezers.multi 3 at 118:16 (random), tweezers.speed 6 at 118:16 (random), paper.premium 4 at 131:32 (random), paper.premium 5 at 131:32 (random) · 12 bought: paper.premium 1 at 42:07 (random), tweezers.speed 3 at 45:12 (random), paper.premium 2 at 53:59 (random), paper.premium 3 at 64:20 (random), tweezers.speed 4 at 87:08 (random), tweezers.multi 1 at 96:13 (random), tweezers.multi 2 at 105:48 (random), tweezers.multi 3 at 109:05 (random), paper.premium 4 at 146:06 (random), tweezers.speed 5 at 148:57 (random), paper.premium 5 at 169:21 (random), tweezers.speed 6 at 175:03 (random) · 12 bought: paper.premium 1 at 40:19 (random), paper.premium 2 at 53:50 (random), paper.premium 3 at 82:43 (random), tweezers.speed 3 at 82:43 (random), tweezers.speed 4 at 84:49 (random), tweezers.multi 1 at 91:25 (random), tweezers.speed 5 at 98:43 (random), paper.premium 4 at 157:04 (random), paper.premium 5 at 169:20 (random), tweezers.multi 2 at 174:51 (random), tweezers.multi 3 at 174:51 (random), tweezers.speed 6 at 174:51 (random) (3 of 3) |
| steady 33 tool.ahead | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.81x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x (3 of 3) |
| steady 33 tool.ahead.play | brush 3.19x, scraper 1.95x, vac 1.45x, Glazier 1.49x, fan with the Glazier 1.78x · brush 3.28x, scraper 1.90x, vac 1.51x, Glazier 1.62x, fan with the Glazier 1.56x · brush 3.35x, scraper 2.20x, vac 1.60x, Glazier 1.38x, fan with the Glazier 1.85x (3 of 3) | brush 3.19x, scraper 1.99x, vac 1.57x, Glazier 1.46x, fan with the Glazier 2.09x · brush 3.28x, scraper 1.87x, vac 1.56x, Glazier 1.36x, fan with the Glazier 1.76x · brush 3.35x, scraper 2.19x, vac 1.78x, Glazier 1.33x, fan with the Glazier 2.05x (3 of 3) |
| steady 33 tool.ahead.shift | **brush 4.11x, scraper 1.82x, vac 1.50x, Glazier 2.44x, fan with the Glazier 0.93x** · **brush 3.91x, scraper 1.76x, vac 1.70x, Glazier 1.62x, fan with the Glazier 0.76x** · **brush 4.41x, scraper 1.76x, vac 1.52x, Glazier 1.42x, fan with the Glazier 1.33x** (0 of 3) | **brush 4.11x, scraper 1.84x, vac 1.64x, Glazier 1.51x, fan with the Glazier 1.34x** · **brush 3.91x, scraper 1.75x, vac 1.69x, Glazier 1.50x, fan with the Glazier 1.27x** · **brush 4.41x, scraper 1.59x, vac 1.68x, Glazier 1.50x, fan with the Glazier 1.04x** (0 of 3) |
| steady 33 removal.rising.seed | **5 < 24 < 51 < 69 < 128 < 229 < 323 < 472 < 544 < 624 < 928 < 1078 < 1251 > 1249 < 1560 < 1750 < 2292 < 2714 < 2968 < 3854 > 3701 < 4751 < 4997 < 5637 < 6822 /s** · 5 < 25 < 49 < 72 < 136 < 231 < 307 < 500 < 602 < 670 < 975 < 1185 < 1410 < 1590 < 1699 < 2099 < 2590 < 2903 < 3112 < 3726 < 3834 < 5223 < 5403 < 5788 < 6777 /s · 5 < 20 < 54 < 69 < 133 < 220 < 308 < 446 < 519 < 568 < 805 < 1141 < 1203 < 1505 < 1719 < 1763 < 2180 < 2710 < 2827 < 3475 < 3664 < 4182 < 5105 < 5845 < 7110 /s (2 of 3) | **5 < 24 < 51 < 70 < 135 < 228 < 251 < 435 < 560 < 577 < 778 < 1082 < 1117 < 1259 < 1650 > 1608 < 2123 < 2184 < 2956 < 3174 < 3957 > 3611 < 5429 > 5341 < 5950 < 7070 /s** · 5 < 25 < 49 < 72 < 137 < 223 < 311 < 488 < 573 < 619 < 856 < 1174 < 1232 < 1567 < 1622 < 1950 < 2179 < 2727 < 2950 < 3505 < 3648 < 4802 < 5056 < 5737 < 6195 /s · **5 < 20 < 54 < 69 < 129 < 202 < 283 < 450 < 475 < 538 < 668 < 830 < 1359 < 1412 < 1901 > 1777 < 2274 < 2575 < 2823 < 3684 < 4051 > 3968 < 5270 < 5462 < 5759 < 5836 /s** (1 of 3) |
| steady 33 tickets.pace | 36 by 259:32, one every 6:35; 40 done · 36 by 254:58, one every 6:26; 40 done · 36 by 259:24, one every 6:36; 40 done (3 of 3) | 36 by 263:27, one every 6:43; 40 done · 36 by 258:55, one every 6:33; 40 done · 36 by 262:18, one every 6:36; 40 done (3 of 3) |
| steady 33 finds.pace | 22 by 259:32, one every 11:48 · 24 by 254:58, one every 10:37 · 23 by 259:24, one every 11:17 (3 of 3) | 22 by 263:27, one every 11:58 · 22 by 258:55, one every 11:46 · 23 by 262:18, one every 11:24 (3 of 3) |
| steady 33 loops.15 | longest gap 9:09 · longest gap 9:14 · longest gap 9:19 (3 of 3) | longest gap 7:41 · longest gap 7:32 · longest gap 7:03 (3 of 3) |
| steady 33 loops.45 | longest gap 11:02 · longest gap 12:15 · longest gap 11:49 (3 of 3) | longest gap 11:55 · longest gap 12:06 · longest gap 12:03 (3 of 3) |
| steady 33 stars.share | 157 by 259:32 (69%); 16 perks taken · 161 by 254:58 (71%); 16 perks taken · 159 by 259:24 (70%); 16 perks taken (3 of 3) | 157 by 263:27 (69%); 16 perks taken · 157 by 258:55 (69%); 16 perks taken · 159 by 262:18 (70%); 16 perks taken (3 of 3) |
| steady 44 share.1:00 | 0.876% · 0.877% · 0.875% (3 of 3) | 0.889% · 0.839% · 0.908% (3 of 3) |
| steady 44 share.2:00 | 7.176% · 7.296% · 7.864% (3 of 3) | 8.044% · 7.474% · 7.955% (3 of 3) |
| steady 44 share.3:00 | 27.189% · 26.476% · 29.619% (3 of 3) | 28.201% · 28.526% · 29.774% (3 of 3) |
| steady 44 share.4:00 | 71.210% · 70.195% · 75.302% (3 of 3) | 75.523% · 74.884% · 79.036% (3 of 3) |
| steady 44 finish | 4:25:08 · 4:26:07 · 4:21:48 (3 of 3) | 4:21:14 · 4:21:44 · 4:19:39 (3 of 3) |
| steady 44 player.share | 58.7% (from 27 min) · 60.6% (from 190 min) · 57.4% (from 28 min) (3 of 3) | 58.3% (from 28 min) · 58.3% (from 22 min) · 58.8% (from 25 min) (3 of 3) |
| steady 44 cadence.30-180 | 55 s · 56 s · 53 s (3 of 3) | 56 s · 55 s · 53 s (3 of 3) |
| steady 44 cadence.180+ | 117 s · 110 s · 117 s (3 of 3) | 108 s · 106 s · 111 s (3 of 3) |
| steady 44 cadence.max | **4:27** · 3:42 · 3:48 (2 of 3) | 3:44 · **4:18** · 3:53 (2 of 3) |
| steady 44 catalog.last | 231 of 231 levels; the last at 4:11:00, 83.852% · 231 of 231 levels; the last at 4:12:42, 83.551% · 231 of 231 levels; the last at 4:07:54, 83.277% (3 of 3) | 231 of 231 levels; the last at 4:08:09, 84.350% · 231 of 231 levels; the last at 4:10:14, 86.615% · 231 of 231 levels; the last at 4:05:09, 83.983% (3 of 3) |
| steady 44 novelty.median | 5:32 · 4:41 · 4:50 (3 of 3) | 5:08 · 4:39 · 4:27 (3 of 3) |
| steady 44 novelty.max | 12:14 · 12:48 · 12:29 (3 of 3) | 13:33 · 12:40 · **15:55** (2 of 3) |
| steady 44 milestone.gap | longest 12:14 (50% to 60%, 3:35:31 to 3:47:45); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 12:05 (300,000 to 500,000, 1:01:23 to 1:13:28); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 12:38 (16% to 20%, 2:28:33 to 2:41:11); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) | longest 12:04 (100,000 to 200,000, 0:42:03 to 0:54:07); shortest 2:28 (1,000 to 2,000, 0:05:48 to 0:08:16) · longest 12:47 (100,000 to 200,000, 0:42:39 to 0:55:25); shortest 2:31 (1,000 to 2,000, 0:05:48 to 0:08:19) · longest 12:14 (16% to 20%, 2:28:10 to 2:40:23); shortest 2:30 (1,000 to 2,000, 0:05:48 to 0:08:18) (3 of 3) |
| steady 44 milestone.floor | shortest 6:01 (35% to 40%, 3:14:20 to 3:20:21) · shortest 6:36 (1,250,000 to 1,500,000, 1:37:49 to 1:44:24) · shortest 6:38 (500,000 to 700,000, 1:11:28 to 1:18:07) (3 of 3) | shortest 6:29 (1,250,000 to 1,500,000, 1:34:04 to 1:40:33) · shortest 6:30 (1,250,000 to 1,500,000, 1:37:49 to 1:44:19) · shortest 6:26 (45% to 50%, 3:23:22 to 3:29:48) (3 of 3) |
| steady 44 payback.rise.seed | 0-30: 7:19; 30-60: 13:29; 60-90: 20:04; 90-120: 19:22; 120-150: 34:37; 150-180: 38:36; 180-210: 39:36; 210-240: 39:20 · 0-30: 6:38; 30-60: 11:22; 60-90: 20:32; 90-120: 20:04; 120-150: 31:38; 150-180: 32:25; 180-210: 42:03; 210-240: 43:56 · 0-30: 6:43; 30-60: 13:08; 60-90: 21:17; 90-120: 19:14; 120-150: 29:01; 150-180: 36:56; 180-210: 36:07; 210-240: 43:44 (3 of 3) | 0-30: 7:19; 30-60: 12:53; 60-90: 22:13; 90-120: 18:59; 120-150: 38:45; 150-180: 38:47; 180-210: 38:44; 210-240: 41:14 · 0-30: 6:38; 30-60: 13:19; 60-90: 20:24; 90-120: 17:24; 120-150: 26:50; 150-180: 28:11; 180-210: 37:46; 210-240: 32:43 · 0-30: 6:43; 30-60: 12:58; 60-90: 20:48; 90-120: 21:59; 120-150: 27:36; 150-180: 35:33; 180-210: 37:28; 210-240: 35:11 (3 of 3) |
| steady 44 payback.time | 41 bought, 29 chosen, 12 random; saving 0.2 s to 4.7 s a minute, median 1.3 s · 41 bought, 34 chosen, 7 random; saving 0.0 s to 5.1 s a minute, median 1.4 s · 41 bought, 34 chosen, 7 random; saving 0.2 s to 5.0 s a minute, median 1.2 s (3 of 3) | 41 bought, 27 chosen, 14 random; saving 0.0 s to 4.2 s a minute, median 1.3 s · 41 bought, 33 chosen, 8 random; saving 0.3 s to 5.1 s a minute, median 1.6 s · 41 bought, 31 chosen, 10 random; saving 0.1 s to 5.0 s a minute, median 1.5 s (3 of 3) |
| steady 44 payback.unseen | 12 bought: tweezers.speed 3 at 36:01 (random), paper.premium 1 at 47:26 (random), paper.premium 2 at 60:14 (random), tweezers.speed 4 at 81:34 (random), tweezers.multi 1 at 93:15 (random), tweezers.multi 2 at 96:14 (random), tweezers.speed 5 at 97:08 (random), paper.premium 3 at 97:42 (random), tweezers.speed 6 at 100:52 (random), tweezers.multi 3 at 111:21 (random), paper.premium 4 at 128:24 (random), paper.premium 5 at 129:15 (random) · 12 bought: tweezers.speed 3 at 48:00 (random), paper.premium 1 at 55:04 (random), paper.premium 2 at 81:39 (random), tweezers.speed 4 at 83:22 (random), tweezers.speed 5 at 92:12 (random), tweezers.multi 1 at 92:42 (random), paper.premium 3 at 99:05 (random), tweezers.multi 2 at 103:03 (random), paper.premium 4 at 106:43 (random), paper.premium 5 at 109:25 (random), tweezers.speed 6 at 113:45 (random), tweezers.multi 3 at 117:47 (random) · 12 bought: tweezers.speed 3 at 45:50 (random), paper.premium 1 at 79:40 (random), tweezers.speed 4 at 84:52 (random), paper.premium 2 at 85:22 (random), paper.premium 3 at 85:22 (random), tweezers.speed 5 at 86:57 (random), paper.premium 4 at 92:30 (random), paper.premium 5 at 98:03 (random), tweezers.speed 6 at 106:05 (random), tweezers.multi 1 at 107:39 (random), tweezers.multi 2 at 108:10 (random), tweezers.multi 3 at 111:09 (random) (3 of 3) | 12 bought: paper.premium 1 at 40:00 (random), tweezers.speed 3 at 51:47 (random), paper.premium 2 at 79:32 (random), tweezers.speed 4 at 94:25 (random), tweezers.multi 1 at 94:55 (random), tweezers.multi 2 at 99:10 (random), paper.premium 3 at 99:52 (random), tweezers.speed 5 at 104:14 (random), tweezers.multi 3 at 119:51 (random), paper.premium 4 at 130:33 (random), tweezers.speed 6 at 141:09 (random), paper.premium 5 at 155:36 (random) · 12 bought: paper.premium 1 at 37:57 (random), tweezers.speed 3 at 47:29 (random), paper.premium 2 at 80:50 (random), tweezers.speed 4 at 82:19 (random), tweezers.multi 1 at 91:06 (random), tweezers.speed 5 at 91:06 (random), paper.premium 3 at 98:28 (random), tweezers.multi 2 at 102:27 (random), tweezers.multi 3 at 111:48 (random), tweezers.speed 6 at 156:51 (random), paper.premium 4 at 158:20 (random), paper.premium 5 at 165:50 (random) · 12 bought: paper.premium 1 at 44:15 (random), tweezers.speed 3 at 44:40 (random), paper.premium 2 at 79:28 (random), tweezers.speed 4 at 85:36 (random), paper.premium 3 at 86:07 (random), tweezers.multi 1 at 105:47 (random), tweezers.speed 5 at 106:17 (random), tweezers.multi 2 at 107:19 (random), tweezers.multi 3 at 109:51 (random), tweezers.speed 6 at 110:54 (random), paper.premium 4 at 119:55 (random), paper.premium 5 at 155:03 (random) (3 of 3) |
| steady 44 tool.ahead | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.49x, Glazier 1.41x, fan with the Glazier 1.78x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x (3 of 3) | brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x · brush 2.87x, scraper 1.41x, vac 1.53x, Glazier 1.41x, fan with the Glazier 1.76x (3 of 3) |
| steady 44 tool.ahead.play | brush 3.27x, scraper 1.83x, vac 1.46x, Glazier 1.38x, fan with the Glazier 2.01x · brush 3.22x, scraper 1.80x, vac 1.92x, Glazier 1.26x, fan with the Glazier 1.70x · brush 3.11x, scraper 1.78x, vac 1.40x, Glazier 1.39x, fan with the Glazier 1.88x (3 of 3) | brush 3.27x, scraper 1.70x, vac 1.83x, Glazier 1.24x, fan with the Glazier 1.81x · brush 3.22x, scraper 1.63x, vac 1.57x, Glazier 1.30x, fan with the Glazier 1.83x · brush 3.11x, scraper 1.75x, vac 1.46x, Glazier 1.43x, fan with the Glazier 2.03x (3 of 3) |
| steady 44 tool.ahead.shift | **brush 4.03x, scraper 1.48x, vac 0.92x, Glazier 1.37x, fan with the Glazier 1.24x** · **brush 3.95x, scraper 1.47x, vac 2.13x, Glazier 2.08x, fan with the Glazier 0.98x** · **brush 3.91x, scraper 1.37x, vac 1.61x, Glazier 1.29x, fan with the Glazier 1.20x** (0 of 3) | **brush 4.03x, scraper 1.28x, vac 1.90x, Glazier 1.48x, fan with the Glazier 1.39x** · **brush 3.95x, scraper 1.31x, vac 1.43x, Glazier 1.47x, fan with the Glazier 1.24x** · brush 3.91x, scraper 1.43x, vac 1.35x, Glazier 1.43x, fan with the Glazier 1.53x (1 of 3) |
| steady 44 removal.rising.seed | **5 < 22 < 48 < 65 < 120 < 199 < 300 < 373 < 516 < 550 < 635 < 924 < 1081 < 1318 < 1735 < 1741 < 2282 < 2322 < 2859 < 3619 < 3676 > 3217 < 5233 > 4446 < 6058 < 7195 /s** · **5 < 22 < 47 < 66 < 117 < 202 < 286 < 378 < 539 < 546 < 688 < 924 < 1116 < 1330 < 1472 < 1687 < 2062 < 2376 < 3019 < 3300 < 3476 > 3244 < 4715 < 5137 < 5387 < 7421 /s** · **5 < 22 < 48 < 70 < 125 < 189 < 310 < 489 < 569 < 603 < 706 < 982 < 1310 < 1481 < 1678 > 1616 < 2457 < 2849 < 2945 < 3470 > 3383 > 3342 < 5094 < 5684 < 5718 < 6875 /s** (0 of 3) | **5 < 22 < 48 < 69 < 121 < 201 < 289 < 475 < 605 < 621 < 797 < 959 < 1196 < 1314 < 1644 < 1805 < 2016 < 2579 < 3129 > 3115 < 3689 < 4104 < 5133 < 5609 < 5952 < 6578 /s** · **5 < 22 < 47 < 67 < 106 < 192 < 285 < 382 < 543 < 565 < 700 < 1000 < 1198 < 1410 < 1746 > 1683 < 2330 < 2657 < 2943 < 3304 < 3587 < 4097 < 4765 < 5576 < 6027 < 6687 /s** · 5 < 22 < 48 < 68 < 125 < 207 < 306 < 483 < 570 < 593 < 782 < 956 < 1272 < 1489 < 1725 < 1782 < 2293 < 2864 < 3065 < 3429 < 4175 < 4217 < 4739 < 6169 < 6582 /s (1 of 3) |
| steady 44 tickets.pace | 36 by 265:08, one every 6:46; 40 done · 36 by 266:07, one every 6:48; 40 done · 36 by 261:48, one every 6:40; 40 done (3 of 3) | 36 by 261:14, one every 6:40; 40 done · 36 by 261:44, one every 6:41; 40 done · 36 by 259:39, one every 6:34; 40 done (3 of 3) |
| steady 44 finds.pace | 25 by 265:08, one every 10:36 · 23 by 266:07, one every 11:34 · 22 by 261:48, one every 11:54 (3 of 3) | 24 by 261:14, one every 10:53 · 24 by 261:44, one every 10:54 · 23 by 259:39, one every 11:17 (3 of 3) |
| steady 44 loops.15 | longest gap 7:54 · longest gap 10:55 · longest gap 7:41 (3 of 3) | longest gap 10:37 · longest gap 10:41 · longest gap 10:20 (3 of 3) |
| steady 44 loops.45 | longest gap 11:18 · longest gap 11:27 · longest gap 11:47 (3 of 3) | longest gap 11:39 · longest gap 11:58 · longest gap 12:12 (3 of 3) |
| steady 44 stars.share | 164 by 265:08 (72%); 16 perks taken · 160 by 266:07 (70%); 16 perks taken · 157 by 261:48 (69%); 16 perks taken (3 of 3) | 162 by 261:14 (71%); 16 perks taken · 161 by 261:44 (71%); 16 perks taken · 160 by 259:39 (70%); 16 perks taken (3 of 3) |
| steady pooled payback.rise | 0-30: 7:02 (122); 30-60: 13:35 (106); 60-90: 19:31 (54); 90-120: 19:22 (72); 120-150: 35:34 (39); 150-180: 38:11 (73); 180-210: 34:35 (44); 210-240: 39:41 (80) · 0-30: 7:12 (122); 30-60: 12:59 (108); 60-90: 22:04 (51); 90-120: 18:53 (76); 120-150: 31:38 (43); 150-180: 38:34 (66); 180-210: 42:03 (48); 210-240: 38:24 (77) · 0-30: 7:12 (123); 30-60: 13:29 (107); 60-90: 22:04 (53); 90-120: 20:04 (75); 120-150: 33:28 (42); 150-180: 36:46 (68); 180-210: 34:31 (42); 210-240: 40:42 (79) (3 of 3) | 0-30: 7:02 (122); 30-60: 13:41 (106); 60-90: 19:42 (52); 90-120: 18:59 (75); 120-150: 34:41 (37); 150-180: 39:43 (71); 180-210: 38:39 (41); 210-240: 41:14 (76) · 0-30: 7:12 (122); 30-60: 13:21 (107); 60-90: 21:03 (51); 90-120: 19:01 (73); 120-150: 29:00 (41); 150-180: 35:05 (75); 180-210: 41:56 (45); 210-240: 38:27 (80) · 0-30: 7:12 (123); 30-60: 13:38 (107); 60-90: 20:54 (51); 90-120: 20:40 (74); 120-150: 31:27 (41); 150-180: 37:12 (70); 180-210: 37:28 (43); 210-240: 39:48 (76) (3 of 3) |
| steady pooled removal.rising | 5 < 22 < 51 < 69 < 125 < 210 < 297 < 430 < 537 < 566 < 757 < 997 < 1199 < 1361 < 1684 < 1783 < 2186 < 2604 < 2892 < 3668 < 3821 < 4126 < 4924 < 5282 < 6537 /s · 5 < 22 < 49 < 70 < 130 < 211 < 289 < 427 < 563 < 595 < 770 < 1024 < 1242 < 1445 < 1625 < 1831 < 2342 < 2656 < 3029 < 3478 < 3828 < 4299 < 5056 < 5483 < 6314 /s · 5 < 21 < 50 < 70 < 127 < 205 < 304 < 444 < 532 < 589 < 730 < 1009 < 1295 < 1486 < 1655 < 1776 < 2246 < 2619 < 2959 < 3487 < 3696 < 3890 < 5051 < 5664 < 6147 /s (3 of 3) | 5 < 22 < 51 < 69 < 129 < 206 < 261 < 418 < 553 < 584 < 767 < 1042 < 1173 < 1348 < 1623 < 1639 < 2106 < 2409 < 2949 < 3367 < 3726 < 3822 < 4950 < 5495 < 5812 < 6864 /s · 5 < 22 < 49 < 71 < 126 < 204 < 307 < 454 < 562 < 596 < 772 < 1090 < 1207 < 1438 < 1640 < 1848 < 2242 < 2689 < 2957 < 3555 < 3852 < 4381 < 4639 < 5783 < 6065 /s · 5 < 21 < 50 < 70 < 126 < 200 < 294 < 465 < 542 < 555 < 764 < 966 < 1266 < 1390 < 1688 < 1763 < 2273 < 2574 < 2994 < 3340 < 3884 < 4029 < 4763 < 5615 < 5818 /s (3 of 3) |
| casual house share.1:00 | 0.248% | 0.246% |
| casual 11 share.1:00 | 0.260% | 0.255% |
| casual 22 share.1:00 | 0.246% | 0.243% |
| casual 33 share.1:00 | 0.262% | 0.258% |
| casual 44 share.1:00 | 0.242% | 0.236% |
| expert house finish | 3:27:53 | 3:28:10 |
| expert 11 finish | 3:29:31 | 3:29:51 |
| expert 22 finish | 3:25:29 | 3:26:28 |
| expert 33 finish | 3:22:03 | 3:20:29 |
| expert 44 finish | 3:24:48 | 3:25:40 |
| casual house finish | 6:11:25 | 6:16:33 |
| casual 11 finish | 6:11:49 | 6:15:24 |
| casual 22 finish | 6:17:08 | 6:11:18 |
| casual 33 finish | 6:09:04 | 6:15:00 |
| casual 44 finish | 6:12:58 | 6:15:49 |
| best house finish | 4:24:40 | 4:25:57 |
| best house share.2:00 vs reference | 1.00x · 1.01x · 1.06x | 1.08x · 0.94x · 1.01x |
| best 11 finish | 4:23:28 | 4:22:41 |
| best 11 share.2:00 vs reference | 0.85x · 0.90x · 0.87x | 0.90x · 0.86x · 0.91x |
| best 22 finish | 4:24:53 | 4:25:12 |
| best 22 share.2:00 vs reference | 1.03x · 0.93x · 0.96x | 0.90x · 0.90x · 0.88x |
| best 33 finish | 4:28:12 | 4:26:38 |
| best 33 share.2:00 vs reference | 0.84x · 0.79x · 0.87x | 0.89x · 0.82x · 1.00x |
| best 44 finish | 4:28:12 | 4:26:08 |
| best 44 share.2:00 vs reference | 0.98x · 0.97x · 0.90x | 0.88x · 0.95x · 0.89x |
| cheapest house finish | 4:35:18 | 4:33:26 |
| cheapest house share.2:00 vs reference | 0.70x · 0.71x · 0.75x | 0.78x · 0.68x · 0.73x |
| cheapest 11 finish | 4:34:43 | 4:35:49 |
| cheapest 11 share.2:00 vs reference | 0.66x · 0.69x · 0.67x | 0.69x · 0.66x · 0.69x |
| cheapest 22 finish | 4:38:07 | 4:35:41 |
| cheapest 22 share.2:00 vs reference | 0.77x · 0.69x · 0.71x | 0.69x · 0.69x · 0.68x |
| cheapest 33 finish | 4:32:46 | 4:30:02 |
| cheapest 33 share.2:00 vs reference | 0.69x · 0.65x · 0.72x | 0.74x · 0.68x · 0.83x |
| cheapest 44 finish | 4:33:18 | 4:35:42 |
| cheapest 44 share.2:00 vs reference | 0.77x · 0.76x · 0.70x | 0.68x · 0.73x · 0.68x |
| random house finish | 4:40:18 · 4:34:21 · 4:33:45 | 4:38:39 · 4:37:57 · 4:41:07 |
| random house share.2:00 vs reference | 0.68x · 0.69x · 0.78x | 0.73x · 0.70x · 0.73x |
| random 11 finish | 4:41:32 · 4:42:02 · 4:39:13 | 4:40:34 · 4:38:14 · 4:40:29 |
| random 11 share.2:00 vs reference | 0.63x · 0.65x · 0.66x | 0.65x · 0.64x · 0.63x |
| random 22 finish | 4:40:11 · 4:36:53 · 4:43:25 | 4:39:43 · 4:38:40 · 4:38:34 |
| random 22 share.2:00 vs reference | 0.79x · 0.72x · 0.73x | 0.68x · 0.69x · 0.66x |
| random 33 finish | 4:36:15 · 4:35:18 · 4:40:07 | 4:38:19 · 4:35:36 · 4:36:11 |
| random 33 share.2:00 vs reference | 0.65x · 0.60x · 0.66x | 0.71x · 0.66x · 0.79x |
| random 44 finish | 4:41:53 · 4:41:57 · 4:31:26 | 4:39:20 · 4:46:08 · 4:36:07 |
| random 44 share.2:00 vs reference | 0.74x · 0.74x · 0.74x | 0.68x · 0.70x · 0.74x |
| saver house finish | 4:24:23 · 4:20:24 · 4:18:46 | 4:27:46 · 4:21:50 · 4:19:19 |
| saver house share.2:00 vs reference | 0.91x · 1.04x · 1.07x | 1.07x · 0.96x · 1.00x |
| saver 11 finish | 4:33:44 · 4:21:16 · 4:28:11 | 4:25:53 · 4:26:17 · 4:24:45 |
| saver 11 share.2:00 vs reference | 0.64x · 0.92x · 0.88x | 0.94x · 0.84x · 0.98x |
| saver 22 finish | 4:24:19 · 4:22:38 · 4:23:32 | 4:27:17 · 4:23:53 · 4:20:48 |
| saver 22 share.2:00 vs reference | 1.00x · 0.97x · 0.94x | 0.91x · 0.90x · 0.89x |
| saver 33 finish | 4:22:34 · 4:26:44 · 4:24:28 | 4:23:10 · 4:26:49 · 4:28:31 |
| saver 33 share.2:00 vs reference | 0.84x · 0.75x · 0.89x | 0.98x · 0.76x · 0.98x |
| saver 44 finish | 4:24:25 · 4:27:15 · 4:25:11 | 4:26:26 · 4:25:35 · 4:28:39 |
| saver 44 share.2:00 vs reference | 1.04x · 0.87x · 0.88x | 0.87x · 0.99x · 0.91x |
| rusher house finish | 4:23:49 · 4:24:33 · 4:20:18 | 4:29:22 · 4:22:03 · 4:26:39 |
| rusher house share.2:00 vs reference | 1.09x · 1.02x · 1.07x | 1.04x · 0.99x · 0.99x |
| rusher 11 finish | 4:21:12 · 4:21:34 · 4:18:37 | 4:28:55 · 4:14:44 · 4:16:12 |
| rusher 11 share.2:00 vs reference | 0.98x · 0.94x · 0.97x | 1.03x · 0.95x · 1.05x |
| rusher 22 finish | 4:30:37 · 4:31:49 · 4:20:53 | 4:19:39 · 4:24:32 · 4:23:39 |
| rusher 22 share.2:00 vs reference | 1.09x · 0.96x · 1.02x | 0.99x · 0.96x · 0.96x |
| rusher 33 finish | 4:28:50 · 4:23:32 · 4:19:25 | 4:23:14 · 4:20:47 · 4:18:06 |
| rusher 33 share.2:00 vs reference | 0.94x · 0.91x · 1.03x | 1.03x · 0.93x · 1.13x |
| rusher 44 finish | 4:30:47 · 4:23:52 · 4:31:10 | 4:25:01 · 4:23:03 · 4:13:45 |
| rusher 44 share.2:00 vs reference | 1.07x · 1.02x · 0.96x | 0.94x · 0.93x · 1.06x |
| nocrew house finish | 7:21:31 · 7:17:26 · 8:40:30 | 7:17:22 · 7:10:55 · 7:11:22 |
| nocrew house share.2:00 vs reference | 0.59x · 0.77x · 0.66x | 0.68x · 0.62x · 0.66x |
| nocrew 11 finish | 7:24:49 · 7:49:26 · 7:43:57 | 6:59:51 · 7:57:30 · 8:34:23 |
| nocrew 11 share.2:00 vs reference | 0.58x · 0.58x · 0.58x | 0.67x · 0.55x · 0.60x |
| nocrew 22 finish | 7:01:14 · 7:29:51 · 7:49:09 | 7:37:49 · 8:15:39 · 7:12:38 |
| nocrew 22 share.2:00 vs reference | 0.69x · 0.60x · 0.65x | 0.59x · 0.70x · 0.58x |
| nocrew 33 finish | 7:45:09 · 6:40:56 · 6:57:45 | 7:17:36 · 8:03:10 · 7:55:45 |
| nocrew 33 share.2:00 vs reference | 0.54x · 0.63x · 0.57x | 0.62x · 0.68x · 0.63x |
| nocrew 44 finish | 7:45:10 · 7:56:15 · 7:36:10 | 8:00:37 · 7:44:08 · 7:24:46 |
| nocrew 44 share.2:00 vs reference | 0.72x · 0.72x · 0.70x | 0.57x · 0.65x · 0.68x |
| manager house share.2:00 vs reference | 0.35x · 0.33x · 0.36x | 0.38x · 0.32x · 0.33x |
| manager 11 share.2:00 vs reference | 0.31x · 0.33x · 0.31x | 0.31x · 0.30x · 0.32x |
| manager 22 share.2:00 vs reference | 0.38x · 0.33x · 0.36x | 0.32x · 0.32x · 0.31x |
| manager 33 share.2:00 vs reference | 0.26x · 0.28x · 0.32x | 0.31x · 0.28x · 0.38x |
| manager 44 share.2:00 vs reference | 0.36x · 0.36x · 0.32x | 0.32x · 0.34x · 0.32x |
| completionist house finish | 4:20:22 · 4:20:18 · 4:18:27 | 4:20:04 · 4:15:52 · 4:18:54 |
| completionist house share.2:00 vs reference | 1.01x · 1.13x · 1.18x | 1.12x · 1.06x · 1.11x |
| completionist 11 finish | 4:14:45 · 4:23:04 · 4:16:48 | 4:19:49 · 4:12:48 · 4:19:25 |
| completionist 11 share.2:00 vs reference | 0.99x · 0.97x · 1.01x | 1.09x · 1.01x · 1.07x |
| completionist 22 finish | 4:22:45 · 4:22:44 · 4:19:43 | 4:17:38 · 4:16:10 · 4:18:56 |
| completionist 22 share.2:00 vs reference | 1.09x · 1.03x · 1.15x | 1.09x · 1.09x · 1.00x |
| completionist 33 finish | 4:18:18 · 4:19:26 · 4:20:12 | 4:21:17 · 4:16:34 · 4:19:50 |
| completionist 33 share.2:00 vs reference | 1.03x · 0.92x · 1.03x | 1.03x · 1.00x · 1.18x |
| completionist 44 finish | 4:17:40 · 4:20:03 · 4:19:56 | 4:15:07 · 4:18:03 · 4:17:35 |
| completionist 44 share.2:00 vs reference | 1.15x · 1.05x · 1.09x | 1.05x · 1.10x · 1.08x |
| steady house payback.plucking | (new) | 0 of 12; the slowest tweezers.speed 4 at 60:32 43:16, 2.6x · 0 of 10; the slowest tweezers.speed 3 at 41:46 29:23, 2.2x; under 20 s tweezers.multi 2 at 186:05 0:15, 0.0x, tweezers.multi 1 at 181:45 0:04, 0.0x · 0 of 12; the slowest tweezers.speed 3 at 46:21 29:23, 2.1x (3 of 3) |
| steady 11 payback.plucking | (new) | 0 of 12; the slowest paper.premium 1 at 44:22 4:30, 0.3x · 0 of 12; the slowest tweezers.speed 4 at 71:07 38:27, 1.7x · 0 of 12; the slowest tweezers.speed 4 at 77:14 20:31, 1.0x (3 of 3) |
| steady 22 payback.plucking | (new) | **1 of 12: tweezers.speed 5 at 80:59 57:51, 3.1x** · 0 of 12; the slowest tweezers.speed 3 at 46:32 29:58, 2.2x · 0 of 12; the slowest tweezers.speed 3 at 44:44 29:58, 2.3x (2 of 3) |
| steady 33 payback.plucking | (new) | 0 of 12; the slowest tweezers.speed 4 at 61:37 43:16, 2.2x · 0 of 12; the slowest tweezers.speed 3 at 45:12 29:23, 2.3x · 0 of 12; the slowest tweezers.speed 5 at 98:43 32:32, 1.6x; under 20 s tweezers.multi 2 at 174:51 0:16, 0.0x (3 of 3) |
| steady 44 payback.plucking | (new) | 0 of 12; the slowest tweezers.speed 3 at 51:47 26:26, 2.1x · 0 of 12; the slowest tweezers.speed 3 at 47:29 29:23, 2.2x · 0 of 12; the slowest tweezers.speed 3 at 44:40 29:23, 2.3x (3 of 3) |
