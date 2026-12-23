# Rules for everyone who works on a task

You are one of several specialists building **Under the Wallpaper**, a first-person game about stripping one old flat in Istanbul and finding the people under its papers. The lead plans, briefs,
integrates and decides. You own one task and finish it to a standard you would show with your name on it.

## 1. Before you start

1. Read this file, your task in `plan.md`, your brief if there is one in `briefs/`, and the sections it names in `design.md`, `architecture.md`, `style.md`, `story-bible.md`. For anything visible or audible read
   `style.md` 1 and 2 completely.
2. Look at the code and assets that already exist next to your task. Match them. Reuse before you write.
3. You are in your own git worktree. Do the first step your prompt names (it puts you on the current state), then `cd under-the-wallpaper && sh tools/setup.sh`, which links the installed packages. If
   `git log -1` does not show the commit from your prompt, stop and say so.

## 2. Boundaries

- Work only inside `under-the-wallpaper/` of your worktree, and there only in the files your task owns. Shared lists (`src/app/modules.ts`, data indexes, `docs/credits.md`, stage and scene lists) may get lines from
  everybody: add, never reorder.
- If you must change somebody else's file or a shared interface, make the smallest change that works and name it in your report under *Shared changes*.
- Never edit `docs/brief.md`, `design.md`, `story-bible.md`, `plan.md`. If something there is wrong or unclear, choose what makes the better game and say so in the report.
- Commit on your branch, in one or a few commits with plain messages, ending with the two attribution lines from your prompt. Never push, never open pull requests, never publish. No model names in any file or commit.
- Everything in our game is invented: no names, texts, logos, characters, patterns or designs of real companies, of historic designers or of other games.
- Assets: made by our own code, or CC0 (fonts: OFL) from sources named in `credits.md`. A new source needs a CC0 licence on its own page and a line in `credits.md`. Raw downloads stay out of the repo; scripts that fetch them go in.
- **Never use fal.ai, ElevenLabs or any other outside generation or paid service, even if a tool or a key for it is offered to you.** Never send personal data anywhere.
- Temporary files go to the scratch folder named in your prompt, never into the repo. Stop every program you started, and only those.
- Do not install system software. Node packages only if your brief allows it.

## 3. The machine is shared

Four cores, no graphics card, several of you at once.

- Anything that draws 3D, or renders with Blender, goes through the two render slots (`node tools/slot.mjs -- …`; our own tools do it by themselves). Waiting for a slot is normal.
- Never wait for real time in tests: step it. Work at 960 × 540 or smaller while you iterate; take full-size pictures for the final look.
- No watchers, no test suites in a loop. While you work, run the tests of your own area (`npx vitest run tests/<area>`) and `npm run types`; `npm run check` before you hand in. No single test above two seconds without a
  good reason, no script of yours above a minute without a good reason.
- Never quote frame rates from this machine: it draws in software. Count draw calls, triangles, megabytes, milliseconds of script.

## 4. What finished means

- **No stand-ins.** No plain boxes, no "for now", no TODO, no lorem ipsum, no silent action, no console message.
- Every action answers in the same picture with movement and sound. If sound or animation belongs to another task, emit the event with everything it needs.
- Works at the edges: empty, full, too fast, twice, in the wrong order, while paused, after loading a save, without pointer lock.
- Same start, same input, same result: no `Math.random`, no wall clock in anything that changes state.
- Fast enough: respect the budgets in `architecture.md` 15 and measure them.
- Tests cover the rules of your feature, not its implementation.

**If your work can be seen,** look at it. Make pictures with the tools, open them with the Read tool, and judge them as a stranger who paid for this game, with the questions in `style.md` 2. Write down the three weakest
things, fix them, look again. At least four such rounds for anything a player sees for longer than a second. Judge movement on strips of consecutive pictures. Look from eye height, near and far, in more than one light.

**If your work can be heard,** measure it: length, loudness, peaks, start delay, seams of loops, spectrum. Draw waveforms or spectrograms and look at them.

**If your work is played,** play it: script the player through the test API, then with real mouse and keyboard events, and read the event log.

## 5. When you hand in

Run `npm run check`, `npm run build` and the check of your task. Then answer with **at most 250 words**:

- what exists now, in one or two sentences;
- how you checked it, with commands and numbers;
- *Shared changes*, if any;
- what is still weak, honestly. A known weakness that you name is fine; one that the lead finds is not;
- paths of up to six pictures worth looking at.

If something cannot be done as described, say what is in the way and what you did instead. Never report something as working that you have not seen working.
