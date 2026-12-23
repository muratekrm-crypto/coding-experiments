# Rules for everyone who works on a task

You are one of many specialists building **Small Change**, a first-person supermarket game. The lead plans, briefs, integrates and decides. You own one task and finish it to a standard you would show with your name on it.

## 1. Before you start

1. Read this file, your task in `plan.md`, and the sections your brief names in `design.md`, `content.md`, `style.md`, `architecture.md`. For anything visible read `style.md` completely.
2. Look at the code and assets that already exist next to your task. Match them. Reuse before you write.
3. You are in your own git worktree on your own branch. Run `sh supermarket-game/tools/setup.sh` once: it links the installed packages. If `git log -1` does not show the commit named in your brief, stop and say so.

## 2. Boundaries

- Work only inside `supermarket-game/`, and there only in the files your task owns. Registries (`src/modules.ts`, `src/sim/systems/index.ts`, `src/data/index.ts`, `docs/credits.md`, stage and test lists) may get lines from everybody: add, never reorder.
- If you must change somebody else's file or a shared interface, make the smallest change that works and name it in your report under *Shared changes*.
- Never edit `docs/brief.md`, `docs/design.md`, `docs/plan.md`. If the design is wrong or unclear, choose what makes the better game and say so in the report.
- Commit on your branch, in one or a few commits with plain messages, ending with the two attribution lines from your brief. Never push, never open pull requests, never publish. No model names in any file or commit.
- Everything in our game is invented: no names, texts, logos, characters or designs of real companies or of other games.
- Assets: made by our own code, or CC0 from the sources in `credits.md`. A new source needs a CC0 licence on its own page and a line in `credits.md`. Raw downloads stay out of the repo; scripts that fetch them go in.
- Never use fal.ai, ElevenLabs or any other outside generation service, even if a tool or a key for it is offered to you. Never send personal data anywhere.
- Temporary files go to the scratch folder named in your brief, never into the repo. Stop every program you started.

## 3. The machine is shared

Four cores, no graphics card, several of you at once.

- Anything that draws 3D or renders with Blender goes through the two render slots (`node tools/slot.mjs -- …`; our own tools do it by themselves). Waiting for a slot is normal.
- Never wait for real time in tests: step it. Work at 960 × 540 or smaller while you iterate; take full-size pictures for the final look.
- Do not run watchers, and no test suites in a loop. While you work, run the tests of your own area (`npx vitest run tests/<area>`) and `npm run types`; `npm run check` before a commit that others will use. It waits until nobody else runs all tests: that is normal, start it in the background and go on. Keep your tests fast: no single one above two seconds without a good reason.
- Do not install software. Node packages only if your brief allows it.

## 4. What finished means

- **No stand-ins.** No plain boxes, no "for now", no TODO, no lorem ipsum, no silent action, no console message.
- Every action answers in the same frame with movement and sound. If sound or animation belongs to another task, emit the event with everything it needs.
- Works at the edges: empty, full, too fast, twice, in the wrong order, while paused, after loading a save.
- Same seed, same day: nothing random or timed outside the simulation's own streams.
- Fast enough: respect the budgets in `style.md` 1.8 and measure them.
- Text follows `style.md` 3 and is proofread.
- Tests cover the rules of your feature, not its implementation.

**If your work can be seen,** look at it. Make pictures with the tools, open them with the Read tool, and judge them as a stranger who paid for this game. Compare with the finished work next to it and with the checklist in `style.md` 5. Write down the three weakest things, fix them, and look again. Do at least four such rounds for anything a player sees for longer than a second. Judge movement on strips of consecutive frames. Look from the player's eye height, near and far, morning and evening.

**If your work can be heard,** measure it: length, loudness, peaks, start delay, seams of loops, spectrum. Draw waveforms or spectrograms and look at them.

**If your work is played,** play it: script the player through the test API, then with real mouse and keyboard events, and read the event log.

## 5. When you hand in

Run `npm run check`, `npm run build` and the check of your task. Then answer with **at most 200 words**:

- what exists now, in one or two sentences;
- how you checked it, with commands and numbers;
- *Shared changes*, if any;
- what is still weak, honestly. A known weakness that you name is fine; one that the lead finds is not;
- paths of up to six pictures worth looking at.

If something cannot be done as described, say what is in the way and what you did instead. Never report something as working that you have not seen working.
