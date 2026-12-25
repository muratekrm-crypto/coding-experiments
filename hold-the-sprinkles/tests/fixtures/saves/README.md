# Saves written by earlier builds

Real saves, each written by an earlier build of the game with that build's own code: for the toy's format 1, and
for every state schema from 2 to 11, the last commit that wrote it (job M7-9). Nothing here was written or edited by
hand. `tests/rules/oldsaves.test.ts` opens every one through the app layer and checks that it opens honestly;
`tests/e2e/oldsaves.spec.ts` puts some of them where the page finds them (IndexedDB, and Import with a file chooser).

## How they were made

`make/make.mjs` takes each commit's own sources out of git (`git archive`, into a scratch folder, never the working
tree), and runs one of two writers against them with plain Node (the build's TypeScript as it was, its own
simulation, player, encoders and checksums):

- `make/write-legacy.mjs` for the single save of before the slots (M1 and the start of M2): the build plays from a
  new game on the house seed (`0x7ab1e7`) and its `SaveManager` saves at the given times into an in-memory store
  with IndexedDB's interface, as its autosave did (the first save, and every tenth, also writes `slot1.backup`).
  The M1 toy had no reference player: its own test helper (`tests/rules/helpers.ts`, `aimAtNearest`) aims the
  tweezers, and with a full pouch the player walks to the chute and pours, as the toy's own pour test does.
- `make/write-slots.mjs` from M2's slots on: the build's reference player (`tools/balance`, the steady model) plays
  one shift on the house seed; at each point a new slot is written by the build's `SlotWriter` (three saves, 20 s
  of play apart, so the slot holds its newest save, the one before, the stage and the session backup, and its index),
  and the newest save is exported with the build's `toFile`. The run log is empty, as `tools/demo-saves.ts` writes
  it; the wall clock reads 2026-12-01 12:00 UTC plus 20 s a save, so the files do not depend on when they were made.

```
node tests/fixtures/saves/make/make.mjs <scratch dir> [name ...]     (from hold-the-sprinkles/, about 3 minutes)
```

The output is the same byte for byte on every run. In each folder: `idb.json.br`, what the build had in IndexedDB
(every key of the `saves` store; byte arrays as `{ "$bytes": base64 }`); `<point>.file.json.br`, the file it exported
at that point; `points.json`, where the build stood at each point as it reported then (tick, sprinkles left, money).
Files are compressed with brotli (`node -e "process.stdout.write(require('zlib').brotliDecompressSync(require('fs').readFileSync(process.argv[1])))" <file>`).

## The saves

Times are of the shift; "levels" counts catalog levels bought.

| Folder | Commit | Format, schema | Layout | What is in it |
| --- | --- | --- | --- | --- |
| `format1` | a6a83baf (M1 exit) | 1, 1 | `slot1`, `slot1.backup` | 0:03, 31,415,421 left (backup 0:01): the toy, the tweezers and the chute |
| `schema2-single` | bd8fe454 (M2, last before the slots) | 2, 2 | `slot1`, `slot1.backup` | 0:15, 8 levels (backup 0:02) |
| `schema2` | 58b413e0 (M2 exit) | 2, 2 | slots 1-3 | 0:05; 1:00 with 6 colonies; 3:00 with 126 levels and 8 colonies |
| `schema3` | 247850b1 (M3 exit) | 2, 3 | slots 1-3 | 0:05; 1:00; 3:00 with 204 levels, 8 colonies, 8 busbots and 8 suction posts |
| `schema4` | cf578eaf (M4 exit) | 2, 4 | slots 1-3 | 0:05 with the tutorial's tickets; 1:00 with 6 perks, 36 stars, 6 finds and a ticket on the rail; 4:28 with one sprinkle left, 21 perks and 25 finds |
| `schema5` | b880c379 (last of schema 5) | 2, 5 | slots 1-3 | 0:05; 1:00; after the bell (4:28) |
| `schema6` | 82cffd1a (last of schema 6) | 2, 6 | slots 1-3 | 0:05; 1:00; after the bell (4:28) |
| `schema7` | 2af40b25 (last of schema 7) | 2, 7 | slots 1-3 | 0:05; 1:00; after the bell (4:20), the Staff Party Fund open |
| `schema8` | 3303a3c4 (last of schema 8) | 2, 8 | slots 1-3 | 0:05; 1:00; after the bell (4:16), the fund open |
| `schema9` | 3fcafc48 (last of schema 9) | 2, 9 | slots 1-3 | 0:05 with a ticket on the rail; 1:00; after the bell (4:25), the fund open |
| `schema10` | a2e1a907 (last of schema 10) | 2, 10 | slots 1-3 | 0:05; 1:00; after the bell (4:25), the fund open |
| `schema11` | a1bcd786 (first of schema 11, which is today's) | 2, 11 | slots 1-3 | the same, with what is on the plate: the donut |

Slot points are `early` (5 minutes, slot 1), `hour` (slot 2) and the last one in slot 3: `late` (3:00, before the
reference player could finish a shift), `last` (one sprinkle left: schema 4 had no bell yet) or `bell` (after it).

## What this build does with each

All of them open (`tests/rules/oldsaves.test.ts`). What the content changes since asked of them (src/sim/serialize.ts):

- `schema3` 3:00 and `schema4` 4:28: seven rows of the late catalog lost levels when it went to fewer, bigger levels
  (M5a, inside schema 5). Each keeps its last level and the lost levels are paid back at what the last build of the
  save's schema charged (`src/content/retired.ts`, `RETIRED_LEVELS`): $4,520,000 and $4,320,000.
- `schema4` 1:00 and 4:28: perk prices rose (M5a, D199); the perks held cost more stars than the save earned, so the
  dearest were put back (two and three of them) until the rest fit.
- `schema4`, every save: the ticket table was reordered during schema 5; its tickets are found again by id
  (`TICKETS_AT_4`), the two rose colour orders as the rows printed in their place.
- `schema5` to `schema9`, after the bell: the busbots' fourth speed level went with schema 10; it is paid back
  ($12,000,000 for schemas 5 and 6, $8,000,000 for 7 and 8, $6,000,000 for 9), into the fund when the fund is open,
  and the purchases counter goes down by one with it.
- The rest: nothing to bring forward.

The world every seed makes has not changed since M1 (`tests/rules/worldpin.test.ts` pins it).
