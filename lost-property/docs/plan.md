# Plan — "Held Until Claimed"

> Contains case titles, no solutions. The solutions are in `story-bible.md` (spoilers).

## Resume here

A new session can carry on from this file alone. Read in this order: `brief.md` (what was asked, read it again at every milestone) → this file → `design.md` (spoiler part from section 16) →
`story-bible.md` (the truth; the game follows it) → `engine.md` (contracts between the parts of the code) → `art-kit.md` (how pictures are made).

- **Branch:** `claude/vigilant-wozniak-8qdcwu`. Everything lives in `lost-property/`. No pull request. Other folders are not touched.
- **Roles:** the main session is the lead: design, planning, integration, checks, final word on quality. Every task below runs in its own subagent. Level → model and effort: see the table in `brief.md`, section 3.
- **Working rules for subagents:** edit only the files your task owns; do not commit; run your own check before you report; write no spoilers into file names, commit messages or console output; only free and CC0 material, every source into `credits.md`.
- **Lead after each task:** run the check, look at the pictures, fix or send back, set the status here, commit, push.
- **Messages to the user** are in Turkish and without spoilers. Build link: see "Published builds" at the end.

**Now:** milestone 0. Status words: `todo`, `doing`, `done`, `again` (failed once), `up` (failed twice, raised one level).

## How a milestone closes

1. New save, real mouse and keyboard, including save and load in the middle. 2. Three blind solvers who see only the screen. 3. Fact check against the story bible. 4. Screenshots studied by the lead. 5. A fresh, strict Steam critic. 6. Everything serious fixed. 7. Published at the same link, committed, a few
spoiler-free pictures and lines to the user.

---

## M0 · Foundation — ends with a playable sandbox: the office, one person, one thing, one slip

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 0.0 | – | Scaffold and contracts (lead) | `package.json`, `tsconfig.json`, `src/render/kit.ts`, first `types.ts` files, `tools/demo.mjs`, `docs/engine.md` | – | `node tools/demo.mjs kit` | done |
| 0.1 | 5 | Render core: stage, one camera, layers, lamp-cut shader, plate kit in workers, geometry for thin real objects (relief, slab, shell, ring, lathe, sheet), holding: turn, settle, open, light; regions and picking; snapshots for notes; stepped clock | `src/core/clock.ts`, `src/core/input.ts`, `src/render/**`, `src/desk/hold.ts`, `src/desk/lamp.ts`, `demo/render*` | 0.0 | `npm run demo:render`: six views as pictures, turning/opening/lighting with a real mouse, region under every pixel, no console errors, CPU time per frame < 4 ms | doing |
| 0.2 | 4 | Story engine: day scripts, asks, shows, tries, gifts, notes → facts, grounds, leaks, traps, Registry answers, register lines, Form 9, hints, saves with migration | `src/story/**`, `src/core/state.ts`, `src/core/strings.ts`, `tests/story/**` | 0.0 | `npm run test:story`: a sample case solved, failed, leaked; saved and loaded after every single step gives the same end | doing |
| 0.3 | 3 | Paper kit: documents drawn from the strings: stocks, type, handwriting, folds, stamps, pressed writing, wear; region per run of text; transcript | `src/paper/**`, `assets/fonts/**`, `demo/paper*`, fonts part of `credits.md` | 0.0 | `npm run demo:paper`: ten sample papers as pictures, transcript equals strings, every run of text can be hit | doing |
| 0.4 | 3 | Sound engine and first set: 6 materials × 3 surfaces, hero sounds, room, rain, tram | `src/audio/**`, `assets/audio/**`, `demo/audio*`, sound part of `credits.md` | 0.0 | `npm run check:audio`: every id decodes, starts within 2 ms, loudness in range, nothing clips; sources and licences listed | doing |
| 0.5 | 3 | Tools: build, play-by-command-line in a real browser, contact sheets, content lint, artifact bundle | `tools/**`, `index.html` | 0.0 | `npm run check` | done |
| 0.6 | 4 | Experiment: the same case with three ways to decide (design 12), throwaway | `prototypes/decide/**` | – | all three playable from start to end | todo |
| 0.7 | 3 | Three blind testers play 0.6 | report only | 0.6 | result written to design 15 | todo |
| 0.8 | 4 | Portrait kit and two finished people as anchors | `src/people/kit.ts`, `src/people/sidney.ts`, `src/people/nora.ts`, `docs/art-kit.md` | 0.1 | pictures at 1080p in three moods, high and low lamp; lead compares with the prototypes | doing |
| 0.9 | 4 | The office: hall, hatch, bench, desk, shelves behind, day and evening | `src/rooms/office/**` | 0.1 | pictures of both views; every object of the bible's room list can be hit | doing |
| 0.10 | 4 | The desk: slip, notes, book, speech strip, stamps, tube, telephone, hands, bench, handing over | `src/desk/**` except hold and lamp | 0.1 0.2 0.3 | sample case played from bell to handover with real mouse and with keys only | todo |

## M1 · Monday — first working day at final quality

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 1.1 | 4 | People: Silas, Tom, Pruett | `src/people/{silas,tom,pruett}.ts` | 0.8 | pictures in all moods, side by side with the anchors | todo |
| 1.2 | 4 | People: Violet, Tilda, Tarrant | `src/people/{violet,tilda,tarrant}.ts` | 0.8 | same | todo |
| 1.3 | 4 | Things: teeth, cigarette cases (find and twin) | `src/cases/{c01,c04}/{things,plates}.ts` | 0.1 | turntable sheets high/low; every clue legible at 1080p and 720p | doing |
| 1.4 | 4 | Things: overcoat with pockets, ring, spectacles | `src/cases/{c02,c03}/{things,plates}.ts` | 0.1 | same | doing |
| 1.5 | 3 | Papers of day 1 and of the room | `src/cases/{c01,c02,c03,c04}/papers.ts`, `src/rooms/office/papers.ts` | 0.3 | picture sheet; texts equal the bible | doing |
| 1.6 | 4 | Cases 1 to 4: data, lines, hints, consequences | `src/cases/{c01..c04}/case.ts`, `strings/en/{c01..c04}.json` | 0.2 | `npm run lint`; text player: right, wrong, leaked, gift | doing |
| 1.7 | 4 | The day: opening, side window, telephone, closing; title screen, menu, settings, transcript, credits | `src/days/d01.ts`, `src/ui/**`, `strings/en/{d01,ui}.json` | 0.10 | full day with real input, new save to lamp off | todo |
| 1.8 | 4 | Music: the piece that everything comes from, its phrases, morning/day/evening | `src/audio/music/**`, `assets/audio/music/**` | 0.4 | stems render, fit together, no loop seam, 10-minute render checked for repeats | doing |
| 1.9 | 3 | Sound pass over the day | `src/audio/map/d01.ts` | 1.7 | every touch has a sound; list with none is empty | todo |
| 1.10 | 3 | Blind solving, 3 solvers | report | all | every case solved by reasoning; every defended answer accepted or fixed | todo |
| 1.11 | 2 | Fact check | report | all | only planted contradictions | todo |
| 1.12 | 4 | Critic | report | all | nothing serious | todo |

## M2 · Tuesday to Thursday

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 2.1 | 4 | People: Rook, Ned, Flood | `src/people/…` | M1 | as 1.1 | todo |
| 2.2 | 4 | People: Stott, Lil, Alfie | 〃 | M1 | 〃 | todo |
| 2.3 | 4 | People: Vaughan, Pym | 〃 | M1 | 〃 | todo |
| 2.4 | 4 | People: Basil, Ivy, Dot | 〃 | M1 | 〃 | todo |
| 2.5 | 4 | People: Rose, Enid, Maud, Harry | 〃 | M1 | 〃 | todo |
| 2.6 | 3 | People: Norman and Dora Crisp | 〃 | 2.4 | 〃 | todo |
| 2.7 | 3 | Things of day 2: hat, cornet case, keys, enamel plate | `src/cases/{c05,c06,c07}/…`, `src/finds/plate` | M1 | as 1.3 | todo |
| 2.8 | 3 | Things of day 3: field books, bag, two suitcases | `src/cases/{c08,c09}/…`, `src/finds/fieldbook` | M1 | 〃 | todo |
| 2.9 | 4 | Things of day 4: watch, weekly ticket, tin trams | `src/cases/{c10,c11}/…`, `src/finds/tram` | M1 | 〃 | todo |
| 2.10 | 4 | Cases 5 to 7 and day 2 | `case.ts`, strings, `src/days/d02.ts` | M1 | as 1.6 | todo |
| 2.11 | 4 | Cases 8 and 9 and day 3 | 〃 `d03.ts` | M1 | 〃 | todo |
| 2.12 | 4 | Cases 10 and 11 and day 4 | 〃 `d04.ts` | M1 | 〃 | todo |
| 2.13 | 2 | Papers of days 2 to 4 | `papers.ts` of these cases | M1 | as 1.5 | todo |
| 2.14 | 2 | Sound of days 2 to 4 | `src/audio/map/…` | 2.10–2.12 | as 1.9 | todo |
| 2.15 | 3/2/4 | Blind solving, fact check, critic | reports | all | milestone rule | todo |

## M3 · Friday and Saturday

| ID | Lv | Goal | Needs | Status |
|---|---|---|---|---|
| 3.1 | 4 | People: Mrs Oriel, Finch, Zofia | M2 | todo |
| 3.2 | 4 | The parrot: a person with feathers | M2 | todo |
| 3.3 | 4 | Case 12, case 13 (the break and the fit by hand), day 5 | M2 | todo |
| 3.4 | 4 | Case 14: register, box of 1901; day 6 | M2 | todo |
| 3.5 | 5 | Case 15: the picture (drawn once, used in days 6 to 11, depends on the save) | 3.1, all twelve people | todo |
| 3.6 | 3 | Finds and papers of days 5 and 6 | M2 | todo |
| 3.7 | 3/2/4 | Blind solving, fact check, critic | all | todo |

## M4 · Monday to Thursday

| ID | Lv | Goal | Needs | Status |
|---|---|---|---|---|
| 4.1 | 4 | Case 16 (five people, six umbrellas), case 17, Form 9, day 7 | M3 | todo |
| 4.2 | 4 | Cases 18 and 19, day 8 | M3 | todo |
| 4.3 | 4 | Cases 20 and 21, day 9 | M3 | todo |
| 4.4 | 5 | Case 22, the register of finds as one long puzzle, day 10 | M3 | todo |
| 4.5 | 3 | Things and papers of days 7 to 10, person: Frith | M3 | todo |
| 4.6 | 3 | Everybody's reactions to the picture, the calendar and the finds | M3 | todo |
| 4.7 | 3/2/4 | Blind solving, fact check, critic | all | todo |

## M5 · The last Friday, the last Saturday

| ID | Lv | Goal | Needs | Status |
|---|---|---|---|---|
| 5.1 | 5 | Friday: the twelve talks, the form that counts, music that grows | M4 | todo |
| 5.2 | 4 | The street at night, the car, the lanterns | M4 | todo |
| 5.3 | 4 | Saturday and Sunday | 5.1 | todo |
| 5.4 | 4 | Miss Askew in person, Sir Aubrey | M4 | todo |
| 5.5 | 3 | Letters, credits, consequences table | 5.1 | todo |
| 5.6 | 3/2/4 | Blind solving **from the first morning**, fact check, critic | all | todo |

## M6 · Polish and pacing

| ID | Lv | Goal | Needs | Status |
|---|---|---|---|---|
| 6.1 | 4 | Pacing pass: a full play-through measured by day; cut and tighten | M5 | todo |
| 6.2 | 4 | Language pass over every line, one hand | M5 | todo |
| 6.3 | 3 | Accessibility: text size, contrast, motion, keys only, captions, transcripts | M5 | todo |
| 6.4 | 3 | Performance, loading, memory, other browsers, window sizes | M5 | todo |
| 6.5 | 3 | Sound and music balance | M5 | todo |
| 6.6 | 2 | Wrapping for a desktop app: instructions and a dry run | M5 | todo |
| 6.7 | 4 | Last critic, last blind solvers | all | todo |

---

## Published builds

*(none yet)*

## Decisions and changes

- 23 Dec: started from section 1 of the brief; no earlier plan for this game on any branch.
- Art direction chosen from prototypes: wood engraving cut live by the lamp (design 8).
