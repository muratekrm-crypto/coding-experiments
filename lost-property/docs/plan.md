# Plan — "Held Until Claimed"

> Contains case titles, no solutions. The solutions are in `story-bible.md` (spoilers).

## Resume here

A new session can carry on from this file alone. Read in this order: `brief.md` (what was asked, read it again at every milestone) → this file → `design.md` (spoiler part from section 16) →
`story-bible.md` (the truth; the game follows it) → `engine.md` (contracts between the parts of the code) → `engine/*.md` (one page per part: render, story, paper, audio, tools, desk, people).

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
| 0.0 | – | Scaffold and contracts (lead) | `package.json`, `tsconfig.json`, first `types.ts` files, `tools/demo.mjs`, `docs/engine.md` | – | `node tools/demo.mjs kit` | done |
| 0.1 | 5 | Render core: stage, camera, layers, lamp-cut shader, plates in workers, thin real objects with joints and slots, holding, lamp, picking, clippings, stepped clock | `src/core/{clock,input,spring,hooks}.ts`, `src/render/**`, `src/desk/{hold,lamp}.ts`, `demo/render*`, `docs/engine/render.md` | 0.0 | `node tools/demo.mjs render --do demo/render.steps.mjs` | doing |
| 0.2 | 4 | Story engine: asking, noting, showing, verdicts, queries, held over, Form 9, gifts, hints, days, saves, text player, story lint | `src/story/**`, `src/core/{state,strings}.ts`, `tests/story/**`, `tools/text.mjs`, `docs/engine/story.md` | 0.0 | `node --test tests/story/*.test.ts` | done |
| 0.3 | 3 | Paper kit: type, handwriting per person, stocks, folds, stamps, pressed writing, regions, transcript | `src/paper/**`, `assets/fonts/**`, `demo/paper*`, `docs/engine/paper.md`, fonts part of `credits.md` | 0.0 | `node tools/demo.mjs paper --do demo/paper.steps.mjs` | done |
| 0.4 | 3 | Sound engine and first set: materials, hero sounds, room, rain, tram | `src/audio/**` except music and map, `assets/audio/**`, `tools/audio/**`, `demo/audio*`, `docs/engine/audio.md`, sound part of `credits.md` | 0.0 | `node tools/audio/check.mjs` | done |
| 0.5 | 3 | Tools: build, play by command line, contact sheets, lint, bundle | `tools/**`, `index.html`, `tests/play/**`, `docs/engine/tools.md` | 0.0 | `node --test tests/play/*.test.mjs` | done |
| 0.8 | 4 | Portrait kit and two finished people as anchors | `src/people/{kit,sidney,nora}.ts`, `docs/engine/people.md` | 0.1 | pictures at 1080p in all moods, high and low lamp; lead compares with `docs/look` | done |
| 0.9 | 4 | The office: hall, hatch, bench, desk, shelves behind, day and evening | `src/rooms/office/**` | 0.1 0.3 | pictures of both views; every object of the bible's room list can be hit | todo |
| 0.10 | 4 | The desk: slip, notes, book, speech strip, stamps, tube, telephone, hands, bench, handing over, saves | `src/desk/**` except hold and lamp, `src/main.ts` | 0.1 0.2 0.3 | sample case played from bell to handover with real mouse and with keys only | todo |

## M1 · Monday — first working day at final quality

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 1.1 | 4 | People: Silas, Tom, Pruett | `src/people/{silas,tom,pruett}.ts` | 0.8 | sheet of all moods beside the anchors | doing |
| 1.2 | 4 | People: Violet, Tilda, Tarrant | `src/people/{violet,tilda,tarrant}.ts` | 0.8 | same | doing |
| 1.3 | 4 | Things: teeth, both cigarette cases, steel spectacles | `src/cases/{c01,c04}/things.ts`, `src/finds/spectacles.ts` | 0.1 | `tools/sheet.mjs`: every side high/low; every clue legible at 1080p and 720p | todo |
| 1.4 | 4 | Things: overcoat with pockets, ring; the gifts of the ninety-day shelf | `src/cases/{c02,c03}/things.ts`, `src/things/gifts.ts` | 0.1 | same | todo |
| 1.5 | 3 | Papers of day 1 and of the room | `src/cases/{c01,c02,c03,c04}/papers.ts`, `src/rooms/office/papers.ts` | 0.3 | picture sheet; texts equal the bible | done |
| 1.6 | 4 | Cases 1 to 4, the first find and the day's scenes: data, lines, hints, consequences | `src/cases/{c01..c04}/case.ts`, `src/days/d01.ts`, `src/finds/lines.ts`, `src/story/content.ts`, `strings/en/{c01..c04,d01,finds,people1,office,registry}.json`, `tests/story/day1.test.ts` | 0.2 | lint; text player: right, weak, wrong, leaked, gift | done |
| 1.7 | 4 | The day on the screen after `docs/engine/first-morning.md`: title label, opening, side window, telephone, closing; menu, settings, transcript, credits | `src/ui/**`, `strings/en/ui.json` | 0.10 | full day with real input, new save to lamp off | todo |
| 1.8 | 4 | Music: the piece everything comes from, its twelve phrases, morning, day, evening | `src/audio/music/**`, `assets/audio/music/**` | 0.4 | stems fit together, no loop seam, 10-minute render checked for repeats | done |
| 1.9 | 3 | Sound pass over the day | `src/audio/map/d01.ts` | 1.7 | every touch has a sound; list with none is empty | todo |
| 1.13 | 4 | Experiment: case 1 with three ways to decide and two ways to examine (design 12) | `src/desk/variants/**` | 0.10 1.6 | all variants playable from bell to handover | todo |
| 1.14 | 3 | Blind testers play the variants; result into design 15; the best one stays | report | 1.13 | clearest "aha", fewest accidental right answers | todo |
| 1.15 | 4 | The clerk's hands, the pointer, string, knot and label | `src/people/clerk*.ts`, `src/things/tag.ts`, `demo/clerk*` | 0.1 0.8 | `node tools/demo.mjs clerk --do demo/clerk.steps.mjs` | todo |
| 1.16 | 3 | Early test of the logic: two blind testers play the first day as text only, while the pictures are being made | report | 1.6 | every case solvable by reasoning in words; refused good arguments repaired before the desk exists | doing |
| 1.10 | 3 | Blind solving, 3 solvers | report | all | every case solved by reasoning; every defended answer accepted or fixed | todo |
| 1.11 | 2 | Fact check against the bible | report | all | only planted contradictions | todo |
| 1.12 | 4 | Critic | report | all | nothing serious | todo |

## M2 · Tuesday to Thursday (cases 5 to 10)

| ID | Lv | Goal | Owns | Needs | Check | Status |
|---|---|---|---|---|---|---|
| 2.1 | 4 | People: Rook, Ned | `src/people/…` | M1 | as 1.1 | todo |
| 2.2 | 4 | People: Stott, Lil, Alfie | 〃 | M1 | 〃 | todo |
| 2.3 | 4 | People: Vaughan, Pym | 〃 | M1 | 〃 | todo |
| 2.4 | 4 | People: Basil, Ivy, Dot | 〃 | M1 | 〃 | todo |
| 2.5 | 4 | People: Rose, Enid, Maud, Harry | 〃 | M1 | 〃 | todo |
| 2.6 | 3 | People: Norman and Dora Crisp | 〃 | 2.4 | 〃 | todo |
| 2.7 | 3 | Things of day 2: hat with its paper, keys, both field books | `src/cases/{c05,c06}/things.ts`, `src/finds/fieldbook.ts` | M1 | as 1.3 | todo |
| 2.8 | 3 | Things of day 3: document bag, two suitcases, piece of enamel, plate in the cupboard | `src/cases/{c07,c08}/things.ts`, `src/finds/plate.ts` | M1 | 〃 | todo |
| 2.9 | 4 | Things of day 4: watch, weekly ticket, both tin trams | `src/cases/{c09,c10}/things.ts`, `src/finds/tram.ts` | M1 | 〃 | todo |
| 2.10 | 4 | Cases 5 and 6, the noon visit, day 2 | `case.ts`, strings, `src/days/d02.ts` | M1 | as 1.6 | todo |
| 2.11 | 4 | Cases 7 and 8, day 3 | 〃 `d03.ts` | M1 | 〃 | todo |
| 2.12 | 4 | Cases 9 and 10, day 4 | 〃 `d04.ts` | M1 | 〃 | todo |
| 2.13 | 2 | Papers of days 2 to 4 | `papers.ts` of these cases | M1 | as 1.5 | todo |
| 2.14 | 2 | Sound of days 2 to 4 | `src/audio/map/…` | 2.10–2.12 | as 1.9 | todo |
| 2.15 | 3/2/4 | Blind solving, fact check, critic | reports | all | milestone rule | todo |

## M3 · Friday and Saturday (cases 11 to 15)

| ID | Lv | Goal | Needs | Status |
|---|---|---|---|---|
| 3.1 | 4 | People: Mrs Oriel, Purvis, Zofia, Flood (he is in the picture) | M2 | todo |
| 3.2 | 4 | The parrot: a person with feathers | M2 | todo |
| 3.3 | 4 | Cases 11, 12, 13 (the break and the fit by hand), day 5 | M2 | todo |
| 3.4 | 4 | Case 14: register, box of 1901; day 6 | M2 | todo |
| 3.5 | 5 | Case 15: the picture (drawn once, used in days 6 to 11) | 3.1, all twelve people | todo |
| 3.6 | 3 | Finds and papers of days 5 and 6 | M2 | todo |
| 3.7 | 3/2/4 | Blind solving, fact check, critic | all | todo |

## M4 · Monday to Thursday (cases 16 to 21)

| ID | Lv | Goal | Needs | Status |
|---|---|---|---|---|
| 4.1 | 4 | Cases 16 and 17, Form 9, day 7; person: Frith | M3 | todo |
| 4.2 | 4 | Cases 18 (five people, six umbrellas, no slip) and 19, day 8 | M3 | todo |
| 4.3 | 4 | Case 20, day 9 | M3 | todo |
| 4.4 | 5 | Case 21, the book of finds as one long puzzle from day 1 on, day 10 | M3 | todo |
| 4.5 | 3 | Things and papers of days 7 to 10 | M3 | todo |
| 4.6 | 3 | Everybody's reactions to the picture, the calendar and the finds, before and after | M3 | todo |
| 4.7 | 3/2/4 | Blind solving, fact check, critic | all | todo |

## M5 · The last Friday, the last Saturday

| ID | Lv | Goal | Needs | Status |
|---|---|---|---|---|
| 5.1 | 5 | Friday: the talks, the form with forty lines, music that grows | M4 | todo |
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
- 23 Dec: story bible rewritten after four outside critics (`notes/bible-critics-1.md`). 21 cases instead of 22; some moved to other days; case numbers in this plan are the new ones.
- 23 Dec: the experiment with three ways to decide is done on the real first case instead of a throwaway (tasks 1.13, 1.14).
